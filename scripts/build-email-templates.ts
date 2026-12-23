import { mkdirSync, writeFileSync } from "node:fs";
/** Writes the sign-in code email for Supabase Auth, using the same design as the order emails. */
const url = process.argv[2];
if (!url?.startsWith("https://")) { console.error("Use: npm run email:templates -- https://your-shop-address"); process.exit(1); }
process.env.NEXT_PUBLIC_SITE_URL = url;
const { verificationCode } = await import("../src/server/email/templates");
mkdirSync("supabase/templates", { recursive: true });
writeFileSync("supabase/templates/sign-in-code.html", verificationCode());
console.log("Wrote supabase/templates/sign-in-code.html. Paste it into Supabase: Authentication, Emails, for both \"Magic Link\" and \"Confirm signup\".");
