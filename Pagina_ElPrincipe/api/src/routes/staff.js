import { Router } from "express";
import { requireEmployee } from "../auth.js";
import { pool } from "../db.js";
import productRoutes from "./staff-products.js";
import orderRoutes from "./staff-orders.js";
import chatRoutes from "./staff-chat.js";

const router = Router();
router.use(requireEmployee);
router.use(productRoutes);
router.use("/orders", orderRoutes);
router.use("/chats", chatRoutes);

router.get("/inventory", async (_req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT p.id AS product_id, p.name, p.brand, p.price, b.id AS branch_id, b.name AS branch_name,
              COALESCE(i.quantity, 0) AS quantity
       FROM products p
       CROSS JOIN branches b
       LEFT JOIN inventory i ON i.product_id = p.id AND i.branch_id = b.id
       WHERE p.active = TRUE AND (p.branch_id IS NULL OR p.branch_id = b.id)
       ORDER BY p.name, b.id`,
    );
    return res.json({ inventory: result.rows });
  } catch (error) {
    return next(error);
  }
});

router.patch("/inventory/:productId/:branchId", async (req, res, next) => {
  const { productId, branchId } = req.params;
  const { quantity } = req.body ?? {};
  if (!/^[a-z0-9-]{1,60}$/.test(productId) || !/^[a-z0-9-]{1,30}$/.test(branchId)) {
    return res.status(400).json({ error: "El producto o la sede no son válidos." });
  }
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 1_000_000) {
    return res.status(400).json({ error: "La cantidad debe ser un entero entre 0 y 1 000 000." });
  }

  try {
    const result = await pool.query(
      `UPDATE inventory SET quantity = $1, updated_at = NOW()
       WHERE product_id = $2 AND branch_id = $3
         AND EXISTS (
           SELECT 1 FROM products p
           WHERE p.id = $2 AND (p.branch_id IS NULL OR p.branch_id = $3)
         )
       RETURNING product_id, branch_id, quantity`,
      [quantity, productId, branchId],
    );
    if (!result.rowCount) return res.status(404).json({ error: "No se encontró ese producto en la sede." });
    return res.json({ inventory: result.rows[0] });
  } catch (error) {
    return next(error);
  }
});

export default router;
