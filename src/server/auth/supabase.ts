import "server-only";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { env, siteUrl } from "../env";
import type { AuthAdapter } from "./types";

type Written = { name: string; value: string; options: CookieOptions }[];
/** Pass `write` where a lost cookie would break sign-in. It gets every cookie Supabase wants to set. */
export async function supabaseServer(write?: (list: Written) => void) {
  const cfg = env.auth();
  if (cfg.mode !== "live") throw new Error("Supabase Auth is not configured.");
  const jar = await cookies();
  return createServerClient(cfg.url, cfg.key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        if (write) return write(list);
        // Server Components cannot write cookies; src/proxy.ts refreshes the session instead.
        try { list.forEach(({ name, value, options }) => jar.set(name, value, options)); } catch {}
      },
    },
  });
}

export const friendly = ({ code = "", message: m }: { code?: string; message: string }) =>
  /^email_address_invalid$|^validation_failed$/.test(code) ? "That email address does not work. Check it for typos."
  : /after \d+ seconds?/i.test(m) ? `We just sent you an email. Wait ${/after (\d+)/i.exec(m)![1]} seconds before asking for another.`
  : code === "over_email_send_rate_limit" || /email rate limit/i.test(m) ? "The shop has reached its limit for sign-in emails. An email you already have may still work. Otherwise try again in an hour."
  : /rate|too many|security purposes/i.test(m) ? "Too many tries. Wait a minute, then ask for a new code."
  : /captcha/i.test(code + m) ? "The bot check did not finish. Reload the page and try again."
  : /expired|invalid/i.test(m) ? "That code is not right or has expired. Check the latest email or ask for a new code."
  : "Sign-in is not responding right now. Try again in a moment.";

export const supabaseAuth: AuthAdapter = {
  name: "supabase",
  async current() {
    const sb = await supabaseServer();
    const { data } = await sb.auth.getClaims();
    const c = data?.claims;
    if (!c?.sub || !c.email || c.is_anonymous) return null;
    return { id: c.sub, email: c.email, aal: c.aal === "aal2" ? "aal2" : "aal1", authenticatedAt: c.iat };
  },
  async requestCode({ email, firstName, captcha }) {
    // Supabase makes a new browser key before it knows whether the email goes out. Saving the key only after a
    // successful send keeps the link from the previous email working when a second request is refused.
    const jar = await cookies(), held: Written = [];
    const sb = await supabaseServer((list) => void held.push(...list));
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: siteUrl() + "/auth/callback", shouldCreateUser: true, data: firstName ? { first_name: firstName } : undefined, captchaToken: captcha } });
    if (error) return { ok: false, error: friendly(error) };
    held.forEach(({ name, value, options }) => jar.set(name, value, options));
    return { ok: true };
  },
  async exchangeCode(code) {
    const jar = await cookies();
    const sb = await supabaseServer((list) => list.forEach(({ name, value, options }) => jar.set(name, value, options)));
    const { data, error } = await sb.auth.exchangeCodeForSession(code);
    if (!error && data.session) return { ok: true };
    if (error?.name === "AuthPKCECodeVerifierMissingError" || error?.code === "bad_code_verifier") return { ok: false, reason: "browser" };
    return { ok: false, reason: /^(flow_state_(expired|not_found)|otp_expired)$/.test(error?.code ?? "") ? "expired" : "link" };
  },
  async verifyCode({ email, code }) {
    const sb = await supabaseServer();
    const { error } = await sb.auth.verifyOtp({ email, token: code, type: "email" });
    return error ? { ok: false, error: friendly(error) } : { ok: true };
  },
  async googleUrl(next) {
    if (!env.googleSignIn()) return null;
    const sb = await supabaseServer();
    const { data } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${siteUrl()}/auth/callback?next=${encodeURIComponent(next)}`, skipBrowserRedirect: true } });
    return data.url;
  },
  async signOut(everywhere) {
    const sb = await supabaseServer();
    await sb.auth.signOut({ scope: everywhere ? "global" : "local" });
  },
  mfa: {
    async status() {
      const sb = await supabaseServer();
      const { data } = await sb.auth.mfa.listFactors();
      const f = data?.totp?.find((x) => x.status === "verified");
      return { enrolled: !!f, factorId: f?.id ?? null };
    },
    async enroll() {
      const sb = await supabaseServer();
      const { data: list } = await sb.auth.mfa.listFactors();
      for (const f of list?.all ?? []) if (f.status === "unverified") await sb.auth.mfa.unenroll({ factorId: f.id });
      const { data, error } = await sb.auth.mfa.enroll({ factorType: "totp", friendlyName: `Authenticator ${new Date().toISOString().slice(0, 10)}` });
      return error || !data ? { error: "Could not start two-step setup. Try again." } : { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
    },
    async verify(factorId, code) {
      const sb = await supabaseServer();
      const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code });
      return error ? { ok: false, error: "That code did not match. Wait for the next one and try again." } : { ok: true };
    },
  },
};
