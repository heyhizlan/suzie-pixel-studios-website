import { connect } from "./env";
import type { Sql } from "../src/server/db";
/** npm run db:seed-demo. Fills a plain Postgres on this computer with the sample shop. Refuses to touch any other database. */
const { db, host } = await connect();
try {
  if (!["localhost", "127.0.0.1"].includes(host)) throw new Error("Sample products only go into a database on this computer.");
  if ((await db.query("select 1 from products limit 1")).rowCount) throw new Error("There are products in here already. Nothing was changed.");
  const { seedDemo } = await import("../src/demo/seed");
  await db.query("begin");
  await seedDemo((async (t: string, p?: unknown[]) => (await db.query(t, p)).rows) as Sql);
  await db.query("commit");
  console.log("Added the sample shop.");
} catch (e) { await db.query("rollback"); console.error((e as Error).message); process.exitCode = 1; } finally { await db.end(); }
