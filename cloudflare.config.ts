import { bindings, defineConfig, defineWorker, triggers } from "cf/config";

/** Values are never written here. Set each one with `npx cf workers secrets`, or in the Cloudflare dashboard. */
const REQUIRED = [
  "NEXT_PUBLIC_SITE_URL", "DATABASE_URL", "HASH_SALT", "CRON_SECRET",
  "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET",
  "GOOGLE_SERVICE_ACCOUNT_EMAIL", "GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY",
  "R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_MEDIA_BUCKET", "R2_MEDIA_PUBLIC_URL",
  "RESEND_API_KEY", "EMAIL_FROM",
  "NEXT_PUBLIC_TURNSTILE_SITE_KEY", "TURNSTILE_SECRET_KEY",
] as const;

/** Move a name into this list once you use it, then set its value. A name listed here without a value stops the deploy. */
const OPTIONAL: readonly string[] = [
  "NEXT_PUBLIC_GA_ID",
  // "EMAIL_REPLY_TO", "R2_FILES_BUCKET", "NEXT_PUBLIC_GOOGLE_SIGN_IN", "GA_API_SECRET",
  // "GOOGLE_SITE_VERIFICATION", "PINTEREST_SITE_VERIFICATION", "STRIPE_AUTOMATIC_TAX", "ADMIN_REQUIRE_MFA",
  // "STRIPE_LIVE_SECRET_KEY", "STRIPE_LIVE_WEBHOOK_SECRET", // the switch itself is in Admin, Settings
];

export default defineConfig({
  worker: defineWorker({
    name: "suzie-pixel-studio",
    entrypoint: "./src/worker.ts",
    compatibilityDate: "2026-12-23",
    assets: { htmlHandling: "none", notFoundHandling: "none", runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"] },
    triggers: [triggers.scheduled({ schedule: "*/15 * * * *" })],
    env: {
      ASSETS: bindings.assets(),
      VINEXT_KV_CACHE: bindings.kv(),
      ...Object.fromEntries([...REQUIRED, ...OPTIONAL].map((k) => [k, bindings.secret()])),
    },
  }),
});
