import { connect } from "./env";
/** npm run admin:grant -- you@example.com [owner|manager|support]. The person must have signed in to the shop once. */
const [email, role = "owner"] = process.argv.slice(2);
if (!email || !["owner", "manager", "support"].includes(role)) { console.error("Use: npm run admin:grant -- you@example.com [owner|manager|support]"); process.exit(1); }
const { db } = await connect();
try {
  const u = (await db.query("select id from auth.users where lower(email) = lower($1)", [email])).rows[0];
  if (!u) throw new Error("Nobody has signed in with that address yet. Sign in to the shop with it once, then run this again.");
  await db.query("insert into profiles (id, email) values ($1, lower($2)) on conflict (id) do nothing", [u.id, email]);
  await db.query("delete from user_roles where user_id = $1", [u.id]);
  await db.query("insert into user_roles (user_id, role) values ($1, $2)", [u.id, role]);
  await db.query("insert into admin_audit_logs (actor_id, actor_email, action, entity, entity_id, summary) values ($1, $2, 'role', 'customer', $3, $4)", [u.id, email, u.id, `Role set to ${role} from the command line`]);
  console.log(`Done. That account now has the ${role} role. Open /admin to continue.`);
} catch (e) { console.error((e as Error).message); process.exitCode = 1; } finally { await db.end(); }
