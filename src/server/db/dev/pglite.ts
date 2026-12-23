import "server-only";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { demoAllowed } from "../../env";
import type { Driver, Sql } from "../index";

/** Embedded Postgres for local review: same migrations, same SQL, same RLS as production. */
export async function openDemoDatabase(dir: string | null = (process.env.DEMO_DATA_DIR ?? ".data/db") || null, seed = true): Promise<Driver> {
  if (!demoAllowed()) throw new Error("The demo database is disabled here.");
  const { PGlite } = await import("@electric-sql/pglite");
  const { pg_trgm } = await import("@electric-sql/pglite/contrib/pg_trgm");
  const path = dir ? join(/*turbopackIgnore: true*/ process.cwd(), dir) : null;
  const marker = path && `${path}.ready`;
  const fresh = !marker || !existsSync(/*turbopackIgnore: true*/ marker);
  if (path && fresh) rmSync(path, { recursive: true, force: true }); // an earlier first run was interrupted
  if (path) mkdirSync(path, { recursive: true });
  const db = new PGlite({ dataDir: path ?? undefined, extensions: { pg_trgm } });
  if (fresh) {
    const root = join(process.cwd(), "supabase/migrations");
    await db.exec(readFileSync(join(process.cwd(), "src/server/db/dev/supabase-shim.sql"), "utf8"));
    for (const f of readdirSync(root).sort()) await db.exec(readFileSync(join(root, f), "utf8"));
  }
  const drv: Driver = {
    query: (async (t: string, p?: unknown[]) => (await db.query(t, p)).rows) as Sql,
    tx: (fn) => db.transaction(async (t) => fn((async (s: string, p?: unknown[]) => (await t.query(s, p)).rows) as Sql)) as never,
  };
  if (fresh && seed) {
    const { seedDemo } = await import("@/demo/seed");
    await drv.tx(seedDemo);
  }
  if (fresh && marker) writeFileSync(marker, new Date().toISOString());
  return drv;
}
