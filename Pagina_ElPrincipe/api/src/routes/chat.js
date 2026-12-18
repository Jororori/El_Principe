import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { pool } from "../db.js";
import { generateChatReply } from "../chatbot.js";

const router = Router();
const visitorKeyPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const messageLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Enviaste muchos mensajes. Espera un momento y vuelve a intentarlo." },
});

function validVisitorKey(value) {
  return typeof value === "string" && visitorKeyPattern.test(value);
}

export function parseOption(body) {
  const option = body?.option;
  if (!option || typeof option !== "object" || Array.isArray(option)) {
    return { error: "Selecciona una opción del chatbot." };
  }
  if (["main_menu", "catalog", "branches", "open_cart", "staff"].includes(option.type)) {
    return { option: { type: option.type } };
  }
  if (["product", "add_to_cart"].includes(option.type)) {
    if (typeof option.productId !== "string" || !/^[a-z0-9-]{1,60}$/i.test(option.productId)) {
      return { error: "El producto seleccionado no es válido." };
    }
    return { option: { type: option.type, productId: option.productId } };
  }
  if (option.type === "more_products") {
    if (!Number.isSafeInteger(option.offset) || option.offset < 8 || option.offset > 100000) {
      return { error: "La página seleccionada no es válida." };
    }
    return { option: { type: option.type, offset: option.offset } };
  }
  return { error: "Selecciona una opción del chatbot." };
}

router.get("/:visitorKey/messages", async (req, res, next) => {
  const { visitorKey } = req.params;
  if (!validVisitorKey(visitorKey)) return res.status(400).json({ error: "La conversación no es válida." });
  const after = req.query.after ?? "0";
  if (typeof after !== "string" || !/^\d+$/.test(after)) {
    return res.status(400).json({ error: "El cursor de mensajes no es válido." });
  }

  try {
    const result = await pool.query(
      `SELECT m.id, m.sender, m.body, m.created_at
       FROM chat_messages m
       JOIN chat_conversations c ON c.id = m.conversation_id
       WHERE c.visitor_key = $1 AND m.id > $2::bigint
       ORDER BY m.id
       LIMIT 100`,
      [visitorKey, after],
    );
    return res.json({
      messages: result.rows.map((message) => ({ ...message, id: String(message.id) })),
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/:visitorKey/messages", messageLimiter, async (req, res, next) => {
  const { visitorKey } = req.params;
  if (!validVisitorKey(visitorKey)) return res.status(400).json({ error: "La conversación no es válida." });
  const parsed = parseOption(req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });

  const account = req.session.account?.role === "customer" ? req.session.account : null;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const conversationResult = await client.query(
      `INSERT INTO chat_conversations (visitor_key, account_id, customer_name)
       VALUES ($1, $2, $3)
       ON CONFLICT (visitor_key) DO UPDATE
         SET account_id = COALESCE(EXCLUDED.account_id, chat_conversations.account_id),
             customer_name = CASE
               WHEN EXCLUDED.customer_name <> '' THEN EXCLUDED.customer_name
               ELSE chat_conversations.customer_name
             END,
             status = CASE
               WHEN chat_conversations.status = 'resolved' THEN 'open'
               ELSE chat_conversations.status
             END,
             updated_at = NOW()
       RETURNING id, status`,
      [visitorKey, account?.id ?? null, account?.name ?? ""],
    );
    const conversation = conversationResult.rows[0];
    const generated = await generateChatReply(client, parsed.option);
    const customerMessage = await client.query(
      `INSERT INTO chat_messages (conversation_id, sender, body)
       VALUES ($1, 'customer', $2)
       RETURNING id, sender, body, created_at`,
      [conversation.id, generated.selectedLabel],
    );
    const botMessage = await client.query(
      `INSERT INTO chat_messages (conversation_id, sender, body)
       VALUES ($1, 'bot', $2)
       RETURNING id, sender, body, created_at`,
      [conversation.id, generated.reply],
    );
    const updated = await client.query(
      `UPDATE chat_conversations
       SET status = CASE WHEN $2 THEN 'needs_staff' ELSE status END,
           updated_at = NOW()
       WHERE id = $1
       RETURNING status`,
      [conversation.id, generated.needsStaff],
    );
    await client.query("COMMIT");
    return res.status(201).json({
      conversationId: conversation.id,
      status: updated.rows[0].status,
      action: generated.action,
      choices: generated.choices,
      messages: [customerMessage.rows[0], botMessage.rows[0]]
        .map((message) => ({ ...message, id: String(message.id) })),
    });
  } catch (error) {
    await client.query("ROLLBACK");
    return next(error);
  } finally {
    client.release();
  }
});

export default router;
