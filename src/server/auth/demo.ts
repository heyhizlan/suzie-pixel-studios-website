import "server-only";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { cookies } from "next/headers";
import { demoAllowed } from "../env";
import { one, query, tx } from "../db";
import { hmac, randomToken, timingSafeEqual } from "../security";
import type { AuthAdapter } from "./types";

/** Local-only sign-in. The code is shown in the demo mailbox (/dev/mailbox) instead of being emailed. */
const guard = () => { if (!demoAllowed()) throw new Error("Demo sign-in is disabled here."); };
const COOKIE = "sps_demo_session";
let secret: string | undefined;
function key() {
  if (secret) return secret;
  const f = ".data/demo-secret";
  if (!existsSync(f)) { mkdirSync(".data", { recursive: true }); writeFileSync(f, randomToken()); }
  return (secret = readFileSync(f, "utf8"));
}

export const demoAuth: AuthAdapter = {
  name: "demo",
  async current() {
    guard();
    const [uid, exp, sig] = (await cookies()).get(COOKIE)?.value.split(".") ?? [];
    if (!sig || Number(exp) < Date.now() || !timingSafeEqual(sig, await hmac(key(), `${uid}.${exp}`))) return null;
    const u = await one<{ id: string; email: string }>("select id, email from auth.users where id = $1", [uid]);
    return u ? { ...u, aal: "aal2" } : null;
  },
  async requestCode({ email, firstName }) {
    guard();
    const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
    await query(`insert into auth.demo_codes (email, code, first_name, expires_at) values ($1, $2, $3, now() + interval '10 minutes')
      on conflict (email) do update set code = excluded.code, first_name = coalesce(excluded.first_name, auth.demo_codes.first_name), attempts = 0, expires_at = excluded.expires_at`, [email, code, firstName ?? null]);
    return { ok: true };
  },
  async verifyCode({ email, code }) {
    guard();
    const uid = await tx(async (q) => {
      const [c] = await q("update auth.demo_codes set attempts = attempts + 1 where email = $1 and expires_at > now() returning *", [email]);
      if (!c || c.attempts > 5 || c.code !== code) return null;
      await q("delete from auth.demo_codes where email = $1", [email]);
      const [u] = await q("insert into auth.users (email, raw_user_meta_data) values ($1, $2::jsonb) on conflict (email) do update set last_sign_in_at = now() returning id", [email, JSON.stringify(c.first_name ? { first_name: c.first_name } : {})]);
      return u.id as string;
    });
    if (!uid) return { ok: false, error: "That code is not right or has expired. Check the latest email or ask for a new code." };
    const exp = Date.now() + 14 * 864e5;
    (await cookies()).set(COOKIE, `${uid}.${exp}.${await hmac(key(), `${uid}.${exp}`)}`, { httpOnly: true, sameSite: "lax", path: "/", expires: exp });
    return { ok: true };
  },
  exchangeCode: async () => ({ ok: false, reason: "link" }),
  googleUrl: async () => null,
  async signOut() { (await cookies()).delete(COOKIE); },
  mfa: null,
};
export const peekDemoCodes = async () => { guard(); return query<{ email: string; code: string; expires_at: string }>("select email, code, expires_at from auth.demo_codes where expires_at > now() order by expires_at desc"); };
