import "./config.js";
import express from "express";
import { fileURLToPath } from "node:url";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import helmet from "helmet";
import { pool } from "./db.js";
import authRoutes from "./routes/auth.js";
import catalogRoutes from "./routes/catalog.js";
import chatRoutes from "./routes/chat.js";
import orderRoutes from "./routes/orders.js";
import staffRoutes from "./routes/staff.js";

const app = express();
const PgSession = connectPgSimple(session);
const isProduction = process.env.NODE_ENV === "production";
const uploadsDirectory = fileURLToPath(new URL("../uploads/", import.meta.url));

app.set("trust proxy", isProduction ? 1 : false);
app.disable("x-powered-by");
app.use(helmet());
app.use("/uploads", express.static(uploadsDirectory, { maxAge: "1d" }));
app.use(express.json({ limit: "20kb" }));
app.use(session({
  name: "elprincipe.sid",
  store: new PgSession({ pool, tableName: "user_sessions", createTableIfMissing: true }),
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true" || (isProduction && process.env.COOKIE_SECURE !== "false"),
    maxAge: 1000 * 60 * 60 * 24 * 7,
  },
}));

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api", catalogRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/staff", staffRoutes);

app.use("/api", (_req, res) => res.status(404).json({ error: "No encontramos ese recurso." }));
app.use((error, _req, res, next) => {
  console.error("Error en API:", error);
  if (res.headersSent) return next(error);
  return res.status(500).json({ error: "Ocurrió un error interno. Inténtalo nuevamente." });
});

export default app;
