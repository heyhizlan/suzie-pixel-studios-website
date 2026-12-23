import { existsSync } from "node:fs";
import pg from "pg";
/** Reads .env.local for command-line scripts. Values already set in the shell win. */
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
export async function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) { console.error("Set DATABASE_URL in .env.local first (see .env.example)."); process.exit(1); }
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  return { db, host: new URL(url).hostname };
}
