import { Router } from "express";
import { pool } from "../db.js";

const router = Router();

router.get("/branches", async (_req, res, next) => {
  try {
    const result = await pool.query("SELECT id, name FROM branches ORDER BY id");
    return res.json({ branches: result.rows });
  } catch (error) {
    return next(error);
  }
});

router.get("/products", async (_req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT p.id, p.name, p.description, p.brand, p.category, p.price, p.tag, p.color, p.image_url,
              COALESCE(
                jsonb_object_agg(b.id, i.quantity ORDER BY b.id)
                  FILTER (WHERE b.id IS NOT NULL),
                '{}'::jsonb
              ) AS stock_by_branch
       FROM products p
       LEFT JOIN inventory i ON i.product_id = p.id
       LEFT JOIN branches b ON b.id = i.branch_id
       WHERE p.active = TRUE
       GROUP BY p.id
       ORDER BY p.name`,
    );
    const products = result.rows.map((product) => ({
      ...product,
      price: Number(product.price),
      stockTotal: Object.values(product.stock_by_branch).reduce((total, quantity) => total + quantity, 0),
    }));
    return res.json({ products });
  } catch (error) {
    return next(error);
  }
});

export default router;
