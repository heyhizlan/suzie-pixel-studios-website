import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { env, siteUrl } from "../env";
import type { AuthAdapter } from "./types";

export async function supabaseServer() {
  const cfg = env.auth();
  if (cfg.mode !== "live") throw new Error("Supabase Auth is not configured.");
  const jar = await cookies();
  return createServerClient(cfg.url, cfg.key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        // Server Components cannot write cookies; src/proxy.ts refreshes the session instead.
        try { list.forEach(({ name, value, options }) => jar.set(name, value, options)); } catch {}
      },
    },
  });
}

export const friendly = ({ code = "", message: m }: { code?: string; message: string }) =>
  /^email_address_invalid$|^validation_failed$/.test(code) ? "That email address does not work. Check it for typos."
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
    const sb = await supabaseServer();
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: siteUrl() + "/auth/callback", shouldCreateUser: true, data: firstName ? { first_name: firstName } : undefined, captchaToken: captcha } });
    return error ? { ok: false, error: friendly(error) } : { ok: true };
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
