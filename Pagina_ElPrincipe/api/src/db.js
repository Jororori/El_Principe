import pg from "pg";

const { Pool } = pg;

export const pool = new Pool({
  ...(process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL }
    : {
        host: process.env.PGHOST ?? "localhost",
        port: Number(process.env.PGPORT ?? 5432),
        database: process.env.PGDATABASE ?? "el_principe",
        user: process.env.PGUSER ?? "el_principe",
        password: process.env.PGPASSWORD,
      }),
  max: 10,
  idleTimeoutMillis: 30_000,
});
