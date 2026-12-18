import { Router } from "express";
import { requireEmployee } from "../auth.js";
import { pool } from "../db.js";

const router = Router();
export const orderStatuses = ["pending", "confirmed", "preparing", "ready", "completed", "cancelled"];
const terminalStatuses = new Set(["completed", "cancelled"]);

export class StaffOrderError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function parseOrderStatus(value) {
  if (!orderStatuses.includes(value)) {
    throw new StaffOrderError("Selecciona un estado válido para el pedido.");
  }
  return value;
}

export function validateOrderStatusTransition(currentStatus, nextStatus) {
  parseOrderStatus(nextStatus);
  if (!orderStatuses.includes(currentStatus)) {
    throw new StaffOrderError("El pedido tiene un estado no reconocido.", 409);
  }
  if (currentStatus === nextStatus) return;
  if (terminalStatuses.has(currentStatus)) {
    throw new StaffOrderError("Los pedidos completados o cancelados no se pueden volver a modificar.", 409);
  }
}

router.use(requireEmployee);

router.get("/", async (_req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT o.id, o.customer_name, o.customer_phone, a.email AS customer_email,
              o.fulfillment, o.pickup_branch_id, pickup.name AS pickup_branch_name,
              o.delivery_address, o.delivery_district, o.delivery_reference,
              o.status, o.total, o.created_at,
              COALESCE(
                jsonb_agg(
                  jsonb_build_object(
                    'productId', p.id,
                    'name', oi.product_name,
                    'quantity', oi.quantity,
                    'unitPrice', oi.unit_price,
                    'allocations', COALESCE(allocation_data.branch_rows, '[]'::jsonb)
                  ) ORDER BY oi.id
                ) FILTER (WHERE oi.id IS NOT NULL),
                '[]'::jsonb
              ) AS items
       FROM orders o
       LEFT JOIN accounts a ON a.id = o.account_id
       LEFT JOIN branches pickup ON pickup.id = o.pickup_branch_id
       LEFT JOIN order_items oi ON oi.order_id = o.id
       LEFT JOIN products p ON p.id = oi.product_id
       LEFT JOIN LATERAL (
         SELECT jsonb_agg(
           jsonb_build_object('branchId', b.id, 'branchName', b.name, 'quantity', oa.quantity)
           ORDER BY b.name
         ) AS branch_rows
         FROM order_allocations oa
         JOIN branches b ON b.id = oa.branch_id
         WHERE oa.order_item_id = oi.id
       ) allocation_data ON TRUE
       GROUP BY o.id, a.email, pickup.name
       ORDER BY o.created_at DESC
       LIMIT 200`,
    );
    return res.json({
      orders: result.rows.map((order) => ({
        ...order,
        total: Number(order.total),
        items: order.items.map((item) => ({
          ...item,
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
          allocations: item.allocations.map((allocation) => ({
            ...allocation,
            quantity: Number(allocation.quantity),
          })),
        })),
      })),
    });
  } catch (error) {
    return next(error);
  }
});

router.patch("/:orderId/status", async (req, res, next) => {
  const { orderId } = req.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderId)) {
    return res.status(400).json({ error: "El identificador del pedido no es válido." });
  }

  let nextStatus;
  try {
    nextStatus = parseOrderStatus(req.body?.status);
  } catch (error) {
    if (error instanceof StaffOrderError) return res.status(error.status).json({ error: error.message });
    return next(error);
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const current = await client.query(
      "SELECT id, status FROM orders WHERE id = $1 FOR UPDATE",
      [orderId],
    );
    if (!current.rowCount) throw new StaffOrderError("No se encontró ese pedido.", 404);
    validateOrderStatusTransition(current.rows[0].status, nextStatus);
    if (current.rows[0].status === nextStatus) {
      await client.query("COMMIT");
      return res.json({ order: { id: orderId, status: nextStatus } });
    }

    if (nextStatus === "cancelled") {
      await client.query(
        `UPDATE inventory i
         SET quantity = i.quantity + allocation.quantity, updated_at = NOW()
         FROM (
           SELECT oi.product_id, oa.branch_id, SUM(oa.quantity)::integer AS quantity
           FROM order_items oi
           JOIN order_allocations oa ON oa.order_item_id = oi.id
           WHERE oi.order_id = $1
           GROUP BY oi.product_id, oa.branch_id
         ) allocation
         WHERE i.product_id = allocation.product_id AND i.branch_id = allocation.branch_id`,
        [orderId],
      );
    }

    await client.query(
      "UPDATE orders SET status = $1 WHERE id = $2",
      [nextStatus, orderId],
    );
    await client.query("COMMIT");
    return res.json({ order: { id: orderId, status: nextStatus } });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error instanceof StaffOrderError) return res.status(error.status).json({ error: error.message });
    return next(error);
  } finally {
    client.release();
  }
});

export default router;
