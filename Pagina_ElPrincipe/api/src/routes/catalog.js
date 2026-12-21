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
              p.branch_id, product_branch.name AS branch_name,
              COALESCE(
                jsonb_object_agg(stock_branch.id, i.quantity ORDER BY stock_branch.id)
                  FILTER (WHERE stock_branch.id IS NOT NULL),
                '{}'::jsonb
              ) AS stock_by_branch
       FROM products p
       LEFT JOIN inventory i ON i.product_id = p.id
       LEFT JOIN branches stock_branch ON stock_branch.id = i.branch_id
       LEFT JOIN branches product_branch ON product_branch.id = p.branch_id
       WHERE p.active = TRUE
       GROUP BY p.id, product_branch.id, product_branch.name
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
