import { neon } from "@neondatabase/serverless";

export class DbNotConfiguredError extends Error {
  constructor() {
    super("DATABASE_URL is not set");
    this.name = "DbNotConfiguredError";
  }
}

function getClient() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new DbNotConfiguredError();
  return neon(url);
}

let schemaReady: Promise<void> | null = null;

function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      const sql = getClient();
      await sql`
        CREATE TABLE IF NOT EXISTS categories (
          id serial PRIMARY KEY,
          name text NOT NULL,
          color text NOT NULL DEFAULT 'blue',
          created_at timestamptz NOT NULL DEFAULT now(),
          CONSTRAINT categories_name_unique UNIQUE (name)
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS transactions (
          id serial PRIMARY KEY,
          category_id integer NOT NULL REFERENCES categories(id),
          amount numeric(12,2) NOT NULL CHECK (amount > 0),
          description text NOT NULL DEFAULT '',
          occurred_on date NOT NULL,
          created_at timestamptz NOT NULL DEFAULT now()
        )
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS idx_transactions_occurred_on
        ON transactions (occurred_on)
      `;
    })().catch((err) => {
      schemaReady = null; // allow retry on next request
      throw err;
    });
  }
  return schemaReady;
}

/** Returns a query client with the schema guaranteed to exist. */
export async function db() {
  const sql = getClient();
  await ensureSchema();
  return sql;
}
