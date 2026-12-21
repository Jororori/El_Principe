import { Router } from "express";
import bcrypt from "bcryptjs";
import { rateLimit } from "express-rate-limit";
import { pool } from "../db.js";
import { requireAccount, validEmail } from "../auth.js";
import {
  createGoogleLinkTransaction,
  exchangeGoogleCode,
  googleAuthorizationUrl,
  googleOAuthConfig,
  GoogleOAuthError,
  isGoogleLinkTransactionValid,
} from "../google-oauth.js";

const router = Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Demasiados intentos. Espera unos minutos e inténtalo otra vez." },
});

function publicAccount(account) {
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    role: account.role,
    googleLinked: Boolean(account.google_sub ?? account.google_linked),
  };
}

function redirectGoogleResult(res, result) {
  return res.redirect(303, `/?googleLink=${encodeURIComponent(result)}`);
}

router.get("/me", async (req, res, next) => {
  if (!req.session.account) return res.json({ account: null });
  try {
    const result = await pool.query("SELECT google_sub IS NOT NULL AS google_linked FROM accounts WHERE id = $1", [
      req.session.account.id,
    ]);
    if (!result.rowCount) {
      delete req.session.account;
      return res.json({ account: null });
    }
    req.session.account.googleLinked = result.rows[0].google_linked;
    return res.json({ account: req.session.account });
  } catch (error) {
    return next(error);
  }
});

router.get("/google/link", requireAccount, async (req, res, next) => {
  const config = googleOAuthConfig();
  if (!config) return redirectGoogleResult(res, "unavailable");
  try {
    const result = await pool.query("SELECT google_sub FROM accounts WHERE id = $1", [req.session.account.id]);
    if (!result.rowCount) return res.status(401).json({ error: "Inicia sesión nuevamente para vincular Google." });
    if (result.rows[0].google_sub) return redirectGoogleResult(res, "already-linked");

    const transaction = createGoogleLinkTransaction(req.session.account.id);
    req.session.googleLinkTransaction = transaction;
    return req.session.save((error) => {
      if (error) return next(error);
      return res.redirect(googleAuthorizationUrl(transaction, config));
    });
  } catch (error) {
    return next(error);
  }
});

router.get("/google/callback", async (req, res, next) => {
  const transaction = req.session.googleLinkTransaction;
  delete req.session.googleLinkTransaction;
  if (!isGoogleLinkTransactionValid(transaction, req.session.account?.id, req.query.state)) {
    return redirectGoogleResult(res, "invalid");
  }
  if (req.query.error) return redirectGoogleResult(res, "cancelled");
  if (typeof req.query.code !== "string" || req.query.code.length > 4096) {
    return redirectGoogleResult(res, "failed");
  }

  const config = googleOAuthConfig();
  if (!config) return redirectGoogleResult(res, "unavailable");
  let identity;
  try {
    identity = await exchangeGoogleCode(req.query.code, transaction, config);
  } catch (error) {
    if (error instanceof GoogleOAuthError) return redirectGoogleResult(res, "failed");
    return next(error);
  }

  try {
    const result = await pool.query(
      "UPDATE accounts SET google_sub = $1 WHERE id = $2 AND google_sub IS NULL RETURNING id",
      [identity.googleSub, transaction.accountId],
    );
    if (!result.rowCount) {
      const current = await pool.query("SELECT google_sub FROM accounts WHERE id = $1", [transaction.accountId]);
      if (current.rows[0]?.google_sub !== identity.googleSub) {
        return redirectGoogleResult(res, current.rowCount ? "already-linked" : "invalid");
      }
    }
    req.session.account.googleLinked = true;
    return req.session.save((error) => {
      if (error) return next(error);
      return redirectGoogleResult(res, "linked");
    });
  } catch (error) {
    if (error.code === "23505") return redirectGoogleResult(res, "conflict");
    return next(error);
  }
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
       RETURNING id, name, email, role, google_sub`,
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
      "SELECT id, name, email, password_hash, role, google_sub FROM accounts WHERE email = lower($1) AND role = $2",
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
