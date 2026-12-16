import { Router } from "express";
import bcrypt from "bcryptjs";
import { rateLimit } from "express-rate-limit";
import { pool } from "../db.js";
import { requireAccount, validEmail } from "../auth.js";

const router = Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Demasiados intentos. Espera unos minutos e inténtalo otra vez." },
});

function publicAccount(account) {
  return { id: account.id, name: account.name, email: account.email, role: account.role };
}

router.get("/me", (req, res) => {
  res.json({ account: req.session.account ?? null });
});

router.post("/register", async (req, res, next) => {
  const { name, email, password } = req.body ?? {};
  if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 70) {
    return res.status(400).json({ error: "Escribe un nombre de entre 2 y 70 caracteres." });
  }
  if (!validEmail(email) || email.length > 254) {
    return res.status(400).json({ error: "Escribe un correo electrónico válido." });
  }
  if (typeof password !== "string" || password.length < 12 || password.length > 72) {
    return res.status(400).json({ error: "La contraseña debe tener entre 12 y 72 caracteres." });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const result = await pool.query(
      `INSERT INTO accounts (name, email, password_hash, role)
       VALUES ($1, lower($2), $3, 'customer')
       RETURNING id, name, email, role`,
      [name.trim(), email, passwordHash],
    );
    req.session.regenerate((error) => {
      if (error) return next(error);
      req.session.account = publicAccount(result.rows[0]);
      return req.session.save((saveError) => {
        if (saveError) return next(saveError);
        return res.status(201).json({ account: req.session.account });
      });
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({ error: "Ya existe una cuenta con ese correo." });
    }
    return next(error);
  }
});

router.post("/login", loginLimiter, async (req, res, next) => {
  const { email, password, accountType } = req.body ?? {};
  if (!validEmail(email) || typeof password !== "string" || password.length > 72) {
    return res.status(400).json({ error: "Correo o contraseña inválidos." });
  }
  if (!["customer", "employee"].includes(accountType)) {
    return res.status(400).json({ error: "Selecciona un tipo de cuenta válido." });
  }

  try {
    const result = await pool.query(
      "SELECT id, name, email, password_hash, role FROM accounts WHERE email = lower($1) AND role = $2",
      [email, accountType],
    );
    const account = result.rows[0];
    if (!account || !(await bcrypt.compare(password, account.password_hash))) {
      return res.status(401).json({ error: "Correo o contraseña incorrectos." });
    }
    await new Promise((resolve, reject) => {
      req.session.regenerate((error) => (error ? reject(error) : resolve()));
    });
    req.session.account = publicAccount(account);
    await new Promise((resolve, reject) => {
      req.session.save((error) => (error ? reject(error) : resolve()));
    });
    return res.json({ account: req.session.account });
  } catch (error) {
    return next(error);
  }
});

router.post("/logout", requireAccount, (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie("elprincipe.sid");
    return res.status(204).end();
  });
});

export default router;
