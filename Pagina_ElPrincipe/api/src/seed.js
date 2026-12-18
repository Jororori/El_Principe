import bcrypt from "bcryptjs";
import { pool } from "./db.js";

export const branches = [
  { id: "centro", name: "Centro" },
  { id: "norte", name: "Norte" },
  { id: "sur", name: "Sur" },
];

export async function seedDatabase() {
  for (const branch of branches) {
    await pool.query(
      "INSERT INTO branches (id, name) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name",
      [branch.id, branch.name],
    );
  }

  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (ADMIN_EMAIL && ADMIN_PASSWORD) {
    if (ADMIN_PASSWORD.length < 12 || ADMIN_PASSWORD.startsWith("replace-")) {
      throw new Error("Configura ADMIN_PASSWORD con una clave propia de al menos 12 caracteres.");
    }
    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
    await pool.query(
      `INSERT INTO accounts (name, email, password_hash, role)
       VALUES ('Administrador', lower($1), $2, 'employee')
       ON CONFLICT (email) DO NOTHING`,
      [ADMIN_EMAIL, passwordHash],
    );
  } else {
    console.warn("No se creó la cuenta inicial: configura ADMIN_EMAIL y ADMIN_PASSWORD.");
  }
}

//
//
//

//
//
//

