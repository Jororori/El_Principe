import { Router } from "express";
import { requireEmployee } from "../auth.js";
import { pool } from "../db.js";

const router = Router();
const conversationIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const chatStatuses = new Set(["open", "needs_staff", "resolved"]);
router.use(requireEmployee);

router.get("/", async (_req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT c.id, COALESCE(NULLIF(c.customer_name, ''), 'Cliente invitado') AS customer_name,
              a.email AS customer_email, c.status, c.created_at, c.updated_at,
              COALESCE(last_message.body, '') AS last_message,
              COALESCE(last_message.sender, '') AS last_sender,
              COALESCE(message_counts.total, 0)::integer AS message_count
       FROM chat_conversations c
       LEFT JOIN accounts a ON a.id = c.account_id
       LEFT JOIN LATERAL (
         SELECT body, sender
         FROM chat_messages
         WHERE conversation_id = c.id
         ORDER BY id DESC
         LIMIT 1
       ) last_message ON TRUE
       LEFT JOIN LATERAL (
         SELECT COUNT(*) AS total
         FROM chat_messages
         WHERE conversation_id = c.id
       ) message_counts ON TRUE
       ORDER BY c.updated_at DESC
       LIMIT 200`,
    );
    return res.json({ conversations: result.rows });
  } catch (error) {
    return next(error);
  }
});

router.get("/:conversationId/messages", async (req, res, next) => {
  const { conversationId } = req.params;
  if (!conversationIdPattern.test(conversationId)) {
    return res.status(400).json({ error: "La conversación no es válida." });
  }

  try {
    const result = await pool.query(
      `SELECT id, sender, body, created_at
       FROM chat_messages
       WHERE conversation_id = $1
       ORDER BY id`,
      [conversationId],
    );
    return res.json({
      messages: result.rows.map((message) => ({ ...message, id: String(message.id) })),
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/:conversationId/messages", async (req, res, next) => {
  const { conversationId } = req.params;
  const body = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  if (!conversationIdPattern.test(conversationId)) {
    return res.status(400).json({ error: "La conversación no es válida." });
  }
  if (!body || body.length > 2000) {
    return res.status(400).json({ error: "La respuesta debe tener entre 1 y 2000 caracteres." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const conversation = await client.query(
      "SELECT id FROM chat_conversations WHERE id = $1 FOR UPDATE",
      [conversationId],
    );
    if (!conversation.rowCount) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "No encontramos esa conversación." });
    }
    const message = await client.query(
      `INSERT INTO chat_messages (conversation_id, sender, body)
       VALUES ($1, 'staff', $2)
       RETURNING id, sender, body, created_at`,
      [conversationId, body],
    );
    await client.query(
      "UPDATE chat_conversations SET updated_at = NOW() WHERE id = $1",
      [conversationId],
    );
    await client.query("COMMIT");
    return res.status(201).json({
      message: { ...message.rows[0], id: String(message.rows[0].id) },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    return next(error);
  } finally {
    client.release();
  }
});

router.patch("/:conversationId/status", async (req, res, next) => {
  const { conversationId } = req.params;
  const { status } = req.body ?? {};
  if (!conversationIdPattern.test(conversationId)) {
    return res.status(400).json({ error: "La conversación no es válida." });
  }
  if (!chatStatuses.has(status)) {
    return res.status(400).json({ error: "Selecciona un estado válido para la conversación." });
  }

  try {
    const result = await pool.query(
      `UPDATE chat_conversations
       SET status = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, status, updated_at`,
      [status, conversationId],
    );
    if (!result.rowCount) return res.status(404).json({ error: "No encontramos esa conversación." });
    return res.json({ conversation: result.rows[0] });
  } catch (error) {
    return next(error);
  }
});

export default router;
