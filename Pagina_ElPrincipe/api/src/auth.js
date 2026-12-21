export function requireAccount(req, res, next) {
  if (!req.session.account) {
    return res.status(401).json({ error: "Inicia sesión para continuar." });
  }
  return next();
}

export function requireCustomer(req, res, next) {
  if (!req.session.account) {
    return res.status(401).json({ error: "Regístrate o inicia sesión con una cuenta de cliente para realizar un pedido." });
  }
  if (req.session.account.role !== "customer") {
    return res.status(403).json({ error: "Solo una cuenta de cliente puede realizar pedidos." });
  }
  return next();
}

export function requireEmployee(req, res, next) {
  if (!req.session.account) {
    return res.status(401).json({ error: "Inicia sesión como personal para continuar." });
  }
  if (req.session.account.role !== "employee") {
    return res.status(403).json({ error: "Esta sección es solo para personal de tienda." });
  }
  return next();
}

export function validEmail(value) {
  return typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
