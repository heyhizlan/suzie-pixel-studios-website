import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { connect } from "./env";

/**
 * npm run db:migrate              applies new files from supabase/migrations, in order
 * npm run db:migrate -- --dry-run lists what would run
 * npm run db:migrate -- --plain   for a plain local Postgres (not Supabase): adds the auth tables Supabase would have
 *
 * Uses the same history table as the Supabase CLI, so `supabase db push` and this script never disagree.
 */
const flags = new Set(process.argv.slice(2)), dir = "supabase/migrations";
const { db, host } = await connect();
try {
  if (flags.has("--plain")) {
    if (!["localhost", "127.0.0.1"].includes(host)) throw new Error("--plain is only for a database on this computer.");
    await db.query(readFileSync("src/server/db/dev/supabase-shim.sql", "utf8"));
  }
  await db.query("create schema if not exists supabase_migrations; create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text)");
  const done = new Set((await db.query("select version from supabase_migrations.schema_migrations")).rows.map((r) => r.version));
  const todo = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort().filter((f) => !done.has(f.split("_")[0]));
  if (!todo.length) console.log("The database is up to date.");
  for (const f of todo) {
    if (flags.has("--dry-run")) { console.log(`Would apply ${f}`); continue; }
    const sql = readFileSync(join(dir, f), "utf8"), [version] = f.split("_");
    await db.query("begin");
    try {
      await db.query(sql);
      await db.query("insert into supabase_migrations.schema_migrations (version, name, statements) values ($1, $2, $3)", [version, f.slice(version.length + 1, -4), [sql]]);
      await db.query("commit");
    } catch (e) { await db.query("rollback"); throw new Error(`${f} failed and was undone: ${(e as Error).message}`); }
    console.log(`Applied ${f}`);
  }
} catch (e) { console.error((e as Error).message); process.exitCode = 1; } finally { await db.end(); }
