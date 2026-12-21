import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { requireCustomer } from "../auth.js";
import { pool } from "../db.js";

const router = Router();
const orderLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Se alcanzó el límite temporal de pedidos. Inténtalo más tarde." },
});

export class OrderError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function parseOrder(body) {
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
  if (name.length < 2 || name.length > 70) throw new OrderError("Escribe tu nombre para el pedido.");
  if (phone.length < 7 || phone.length > 24) throw new OrderError("Escribe un teléfono de contacto válido.");
  if (!["pickup", "delivery"].includes(body.fulfillment)) {
    throw new OrderError("Selecciona recojo en sede o delivery.");
  }
  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 30) {
    throw new OrderError("El carrito no contiene productos válidos.");
  }

  const itemMap = new Map();
  for (const item of body.items) {
    if (typeof item?.productId !== "string" || !/^[a-z0-9-]{1,60}$/.test(item.productId)) {
      throw new OrderError("Hay un producto inválido en el carrito.");
    }
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) {
      throw new OrderError("La cantidad de un producto no es válida.");
    }
    itemMap.set(item.productId, (itemMap.get(item.productId) ?? 0) + item.quantity);
  }
  if ([...itemMap.values()].some((quantity) => quantity > 99)) {
    throw new OrderError("La cantidad solicitada supera el límite por producto.");
  }

  const branchId = typeof body.branchId === "string" ? body.branchId : "";
  const address = typeof body.address === "string" ? body.address.trim() : "";
  const district = typeof body.district === "string" ? body.district.trim() : "";
  if (body.fulfillment === "pickup" && !/^[a-z0-9-]{1,30}$/.test(branchId)) {
    throw new OrderError("Selecciona una sede para recoger tu pedido.");
  }
  if (body.fulfillment === "delivery" && (address.length < 5 || address.length > 120 || district.length < 2 || district.length > 70)) {
    throw new OrderError("Completa una dirección y una zona válidas para el delivery.");
  }

  return {
    name,
    phone,
    fulfillment: body.fulfillment,
    branchId,
    address,
    district,
    reference: typeof body.reference === "string" ? body.reference.trim().slice(0, 120) : "",
    items: [...itemMap.entries()].map(([productId, quantity]) => ({ productId, quantity })).sort((a, b) => a.productId.localeCompare(b.productId)),
  };
}

export async function createOrderInTransaction(client, order, accountId) {
  if (!accountId) {
    throw new OrderError("Regístrate o inicia sesión con una cuenta de cliente para realizar un pedido.", 401);
  }
  if (order.fulfillment === "pickup") {
    const branchResult = await client.query("SELECT id FROM branches WHERE id = $1", [order.branchId]);
    if (!branchResult.rowCount) throw new OrderError("La sede seleccionada no existe.");
  }

  const productIds = order.items.map((item) => item.productId);
  const productResult = await client.query(
    "SELECT id, name, price FROM products WHERE active = TRUE AND id = ANY($1::text[]) ORDER BY id",
    [productIds],
  );
  if (productResult.rowCount !== order.items.length) {
    throw new OrderError("Uno o más productos ya no están disponibles.");
  }
  const productsById = new Map(productResult.rows.map((product) => [product.id, product]));
  const prices = new Map(productResult.rows.map((product) => [product.id, Number(product.price)]));
  const total = order.items.reduce((sum, item) => sum + prices.get(item.productId) * item.quantity, 0);

  const orderResult = await client.query(
    `INSERT INTO orders (account_id, customer_name, customer_phone, fulfillment, pickup_branch_id,
                         delivery_address, delivery_district, delivery_reference, total)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING id`,
    [
      accountId,
      order.name,
      order.phone,
      order.fulfillment,
      order.fulfillment === "pickup" ? order.branchId : null,
      order.fulfillment === "delivery" ? order.address : null,
      order.fulfillment === "delivery" ? order.district : null,
      order.fulfillment === "delivery" ? order.reference : null,
      total,
    ],
  );
  const orderId = orderResult.rows[0].id;
  const allocationBranches = order.fulfillment === "pickup"
    ? [order.branchId]
    : (await client.query("SELECT id FROM branches ORDER BY id")).rows.map((branch) => branch.id);

  for (const item of order.items) {
    const stockResult = await client.query(
      `SELECT i.branch_id, i.quantity
       FROM inventory i
       WHERE i.product_id = $1 AND i.branch_id = ANY($2::text[])
       ORDER BY i.branch_id
       FOR UPDATE`,
      [item.productId, allocationBranches],
    );
    const totalStock = stockResult.rows.reduce((sum, row) => sum + row.quantity, 0);
    if (totalStock < item.quantity) {
      const product = productResult.rows.find((row) => row.id === item.productId);
      throw new OrderError(`No hay stock suficiente de ${product.name} para este pedido.`, 409);
    }

    const itemResult = await client.query(
      "INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price) VALUES ($1, $2, $3, $4, $5) RETURNING id",
      [orderId, item.productId, productsById.get(item.productId).name, item.quantity, prices.get(item.productId)],
    );
    let remaining = item.quantity;
    for (const stock of stockResult.rows) {
      if (remaining === 0) break;
      const allocated = Math.min(remaining, stock.quantity);
      if (allocated === 0) continue;
      await client.query(
        "UPDATE inventory SET quantity = quantity - $1, updated_at = NOW() WHERE product_id = $2 AND branch_id = $3",
        [allocated, item.productId, stock.branch_id],
      );
      await client.query(
        "INSERT INTO order_allocations (order_item_id, branch_id, quantity) VALUES ($1, $2, $3)",
        [itemResult.rows[0].id, stock.branch_id, allocated],
      );
      remaining -= allocated;
    }
  }

  return { orderId, total };
}

router.post("/", requireCustomer, orderLimiter, async (req, res, next) => {
  let order;
  try {
    order = parseOrder(req.body);
  } catch (error) {
    if (error instanceof OrderError) return res.status(error.status).json({ error: error.message });
    return next(error);
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { orderId, total } = await createOrderInTransaction(
      client,
      order,
      req.session.account?.role === "customer" ? req.session.account.id : null,
    );
    await client.query("COMMIT");
    return res.status(201).json({ orderId, total });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error instanceof OrderError) return res.status(error.status).json({ error: error.message });
    return next(error);
  } finally {
    client.release();
  }
});

export default router;
