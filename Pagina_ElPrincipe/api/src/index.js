import { mkdir, readFile } from "node:fs/promises";
import app from "./app.js";
import { pool } from "./db.js";
import { seedDatabase } from "./seed.js";

const port = Number(process.env.PORT ?? 4000);
if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32 || process.env.SESSION_SECRET.startsWith("replace-")) {
  throw new Error("Configura SESSION_SECRET con al menos 32 caracteres.");
}

try {
  const schema = await readFile(new URL("../schema.sql", import.meta.url), "utf8");
  await pool.query(schema);
  await mkdir(new URL("../uploads/", import.meta.url), { recursive: true });
  await seedDatabase();
  app.listen(port, () => console.log(`API de El Príncipe lista en el puerto ${port}.`));
} catch (error) {
  console.error("No se pudo iniciar la API:", error);
  await pool.end();
  process.exitCode = 1;
}
