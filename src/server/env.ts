import "server-only";
import { runtimeEnv } from "@/lib/runtime-env";

/**
 * One place that decides which integrations are real.
 *
 * Demo adapters (embedded database, local sign-in codes, simulated checkout …) exist so the whole
 * shop can be reviewed without credentials. They are impossible to reach in production:
 *   - in development they are used only when the real credential is missing;
 *   - in a production build they additionally need ALLOW_DEMO_ADAPTERS=true AND a localhost site URL.
 */
const read = (key: string) => {
  const v = process.env[key]?.trim();
  return v ? v : undefined;
};

export const siteUrl = () => (read("NEXT_PUBLIC_SITE_URL") ?? read("SITE_URL") ?? "http://localhost:3000").replace(/\/$/, "");

const isLocalhost = () => {
  try {
    return ["localhost", "127.0.0.1"].includes(new URL(siteUrl()).hostname);
  } catch {
    return false;
  }
};

export function demoAllowed(): boolean {
  if (process.env.NODE_ENV !== "production") return isLocalhost();
  return read("ALLOW_DEMO_ADAPTERS") === "true" && isLocalhost();
}

export type PayMode = "test" | "live";
const STRIPE = { test: ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"], live: ["STRIPE_LIVE_SECRET_KEY", "STRIPE_LIVE_WEBHOOK_SECRET"] } as const;

export class MissingConfigError extends Error {
  constructor(what: string, keys: string[]) {
    super(`${what} is not configured. Set ${keys.join(", ")}.`);
    this.name = "MissingConfigError";
  }
}

function choose<T extends object>(what: string, keys: string[], build: (v: string[]) => T): (T & { mode: "live" }) | { mode: "demo" } {
  const values = keys.map(read);
  if (values.every(Boolean)) return { ...build(values as string[]), mode: "live" };
  if (demoAllowed()) return { mode: "demo" };
  throw new MissingConfigError(what, keys);
}

export const env = {
  database: () => choose("The database", ["DATABASE_URL"], ([url]) => ({ url })),
  auth: () => choose("Supabase Auth", ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"], ([url, key]) => ({ url, key })),
  /** Connected as soon as either pair of keys is there. Which pair gets used is the owner's switch, see payments/stripe.ts. */
  stripe: () => ([...STRIPE.test, ...STRIPE.live].some(read) ? ({ mode: "live" } as const) : choose("Stripe", [...STRIPE.test], () => ({}))),
  /** True, or why this mode cannot be used. A key in the wrong slot is refused, so test can never charge anyone. */
  stripeReady: (mode: PayMode): true | string => {
    const [key, hook] = STRIPE[mode].map(read);
    if (!key || !hook) return `Not set up yet. Add ${STRIPE[mode].filter((k) => !read(k)).join(" and ")} in the hosting settings.`;
    if (!new RegExp(`^(sk|rk)_${mode}_`).test(key)) return `${STRIPE[mode][0]} does not hold a ${mode} key. It should start with sk_${mode}_.`;
    return hook.startsWith("whsec_") ? true : `${STRIPE[mode][1]} should start with whsec_.`;
  },
  stripeKeys: (mode: PayMode) => {
    if (env.stripeReady(mode) !== true) throw new MissingConfigError(`Stripe (${mode})`, [...STRIPE[mode]]);
    return { secretKey: read(STRIPE[mode][0])!, webhookSecret: read(STRIPE[mode][1])! };
  },
  drive: () => choose("Google Drive", ["GOOGLE_SERVICE_ACCOUNT_EMAIL", "GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY"], ([email, key]) => ({ email, privateKey: key.replace(/\\n/g, "\n") })),
  media: () => choose("Image storage (R2)", ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_MEDIA_BUCKET", "R2_MEDIA_PUBLIC_URL"], ([accountId, accessKeyId, secretAccessKey, bucket, publicUrl]) => ({ accountId, accessKeyId, secretAccessKey, bucket, publicUrl: publicUrl.replace(/\/$/, "") })),
  email: () => choose("Resend", ["RESEND_API_KEY", "EMAIL_FROM"], ([apiKey, from]) => ({ apiKey, from, replyTo: read("EMAIL_REPLY_TO") })),
  r2Files: () => {
    const [accountId, accessKeyId, secretAccessKey, bucket] = ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_FILES_BUCKET"].map(read);
    return accountId && accessKeyId && secretAccessKey && bucket ? { accountId, accessKeyId, secretAccessKey, bucket } : null;
  },
  turnstile: () => {
    const siteKey = read("NEXT_PUBLIC_TURNSTILE_SITE_KEY"), secret = read("TURNSTILE_SECRET_KEY");
    return siteKey && secret ? { siteKey, secret } : null;
  },
  stripeTax: () => read("STRIPE_AUTOMATIC_TAX") === "true",
  adminMfaRequired: () => read("ADMIN_REQUIRE_MFA") !== "false",
  googleSignIn: () => read("NEXT_PUBLIC_GOOGLE_SIGN_IN") === "true",
  cronSecret: () => read("CRON_SECRET"),
  hashSalt: () => read("HASH_SALT") ?? (demoAllowed() ? "local-demo-salt" : (() => { throw new MissingConfigError("The hash salt", ["HASH_SALT"]); })()),
};

/** Status list for Admin → Settings. Never includes values. */
export function integrationStatus() {
  const probe = (label: string, fn: () => { mode: string } | null, note: string) => {
    try {
      const r = fn();
      return { label, state: r === null ? "off" : "mode" in r && r.mode === "demo" ? "demo" : "live", note } as const;
    } catch (e) {
      return { label, state: "missing", note: (e as Error).message } as const;
    }
  };
  return [
    probe("Database", env.database, "Supabase Postgres"),
    probe("Customer sign-in", env.auth, "Supabase Auth"),
    probe("Payments", env.stripe, "Stripe Checkout"),
    probe("Private files", env.drive, "Google Drive"),
    probe("Product images", env.media, "Cloudflare R2"),
    probe("Email", env.email, "Resend"),
    probe("Bot protection", () => (env.turnstile() ? { mode: "live" } : null), "Cloudflare Turnstile"),
    probe("Google Analytics", () => (runtimeEnv("NEXT_PUBLIC_GA_ID") ? { mode: "live" } : null), "Only loads after a visitor accepts"),
  ];
}
