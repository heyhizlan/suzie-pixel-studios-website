import { createHash, randomUUID } from "node:crypto";

/** Stands in for Supabase Auth over HTTP, checking the browser key the way the real one does. */
export function fakeSupabase(url: string) {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const flows = new Map<string, { challenge: string; email: string; used: boolean }>();
  const users = new Map<string, string>(), live = new Map<string, string>();
  const state = { limit: null as string | null, last: "", tokenCalls: 0, users };
  const reply = (status: number, body: object, code?: string) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "x-supabase-api-version": "2024-01-01", ...(code ? { "x-sb-error-code": code } : {}) } });
  const fail = (status: number, code: string, message: string) => reply(status, { code, message }, code);
  const user = (email: string) => ({ id: users.get(email), aud: "authenticated", role: "authenticated", email, app_metadata: { provider: "email" }, user_metadata: {}, created_at: new Date().toISOString() });
  async function handle(req: Request): Promise<Response> {
    const u = new URL(req.url), path = u.pathname.replace("/auth/v1", "");
    if (path === "/otp") {
      const b = await req.json();
      if (state.limit) return fail(429, "over_email_send_rate_limit", state.limit);
      state.last = randomUUID(); flows.set(state.last, { challenge: b.code_challenge, email: b.email, used: false });
      return reply(200, {});
    }
    if (path === "/token") {
      state.tokenCalls++;
      const b = await req.json(), f = flows.get(b.auth_code);
      if (!f || f.used) return fail(404, "flow_state_not_found", "invalid flow state, no valid flow state found");
      if (createHash("sha256").update(b.code_verifier).digest("base64url") !== f.challenge) return fail(400, "bad_code_verifier", "code challenge does not match previously saved code verifier");
      f.used = true;
      const now = Math.floor(Date.now() / 1000), sub = users.get(f.email)!;
      const access = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub, email: f.email, aal: "aal1", role: "authenticated", aud: "authenticated", iss: `${url}/auth/v1`, session_id: randomUUID(), iat: now, exp: now + 3600, pad: "x".repeat(3000) })}.${Buffer.from("signature").toString("base64url")}`;
      live.set(access, f.email);
      return reply(200, { access_token: access, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: randomUUID(), user: user(f.email) });
    }
    const token = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "", email = live.get(token);
    if (path === "/user") return email ? reply(200, user(email)) : fail(403, "session_not_found", "Session not found");
    if (path === "/logout") { live.delete(token); return new Response(null, { status: 204 }); }
    return fail(404, "not_found", path);
  }
  return { state, handle };
}
