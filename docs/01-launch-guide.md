# Launch guide

From "works on my computer" to "takes real money". Do the steps in order. Everything runs in test mode until the very last one, and you can stop anywhere.

Keep one private file while you go: copy `.env.example` to `.env.cloudflare` and fill it in as each step gives you a value. Git ignores that file. Don't email it, don't paste it in chats.

## Checklist

| | What | Gives you | Cost to start |
| --- | --- | --- | --- |
| ☐ | 1. Domain on Cloudflare | `NEXT_PUBLIC_SITE_URL` | the domain |
| ☐ | 2. Two random strings | `HASH_SALT`, `CRON_SECRET` | free |
| ☐ | 3. Supabase project | `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | free to try |
| ☐ | 4. Resend | `RESEND_API_KEY`, `EMAIL_FROM` | free to try |
| ☐ | 5. Turnstile | `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | free |
| ☐ | 6. Google Drive service account | `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` | free |
| ☐ | 7. R2 picture bucket | five `R2_` values | free to 10 GB |
| ☐ | 8. Stripe, test mode | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | free |
| ☐ | 9. First deploy, still in test mode | a real address | see [costs](07-costs.md) |
| ☐ | 10. Make yourself owner, fill in Settings | | |
| ☐ | 11. Products, pictures, files | | |
| ☐ | 12. Test everything with real services | | |
| ☐ | 13. Legal pages read by someone qualified | | |
| ☐ | 14. Live payments | `STRIPE_LIVE_SECRET_KEY`, `STRIPE_LIVE_WEBHOOK_SECRET` | Stripe's fees |

## 1. Domain

Add the domain to a Cloudflare account and wait until it says Active. Decide on one address, `https://your-shop.com` or `https://www.your-shop.com`, and use exactly that everywhere below. No slash at the end.

## 2. Random strings

Run this twice. One result is `HASH_SALT`, the other is `CRON_SECRET`.

```bash
openssl rand -base64 32
```

Don't change `HASH_SALT` later.

## 3. Supabase (database and sign-in)

**Where this stands (31 December 2026):** the project `suzie-pixel-studio` exists in US East, on the free plan. It had paused itself and was woken up. All four migration files are in and match this repository, and the shop has run on it from a Mac. Steps 1 to 3 are done, and step 4 only needs repeating when a new migration file shows up. Still to do: steps 5 to 9.

The free plan allows two running projects per person and has no automatic backups.

**It also falls asleep.** After about a week with little database activity Supabase pauses the project. It emails you about a week before, and again when it happens. While paused, the whole shop is down: no pages, no sign-in, no orders. Nothing is lost, and **Resume project** in the dashboard brings it back within minutes, but you have to press it, and only within a year. Fine while building. Move to Pro before launch: paid projects never pause.

1. Create a project. Pick the region closest to most of your customers (US East suits a mostly American audience).
2. **Connect**, then **Transaction pooler**, port 6543. That is `DATABASE_URL`. Put your password in, and add this to the end: `?uselibpqcompat=true&sslmode=require`
   The connection is encrypted. If the password has symbols like `@`, `#`, `/` or `$`, URL-encode them, or make a password from letters and numbers only.
3. **Project settings, API keys**: copy the project URL and the *publishable* key. Leave the secret key alone. This project never uses it.
4. Put those three in `.env.local` as well, then create the tables. For this one command, use the **Session pooler** string (port 5432) in `DATABASE_URL`.

```bash
npm run db:migrate -- --dry-run
```

```bash
npm run db:migrate
```

5. **Authentication, Sign in / Providers, Email**: on. OTP length **6**, expiry **600** seconds (the sign-in page tells people their code works for 10 minutes).
6. **Authentication, URL configuration**: Site URL is your address. Add `https://your-shop.com/auth/callback` to the redirect list.
7. **Do step 4 first.** On the free plan Supabase locks the email templates until your own sender is connected. Then **Authentication, Emails, Templates**: customers get a 6-digit code, not a link, so the default templates won't do. Build yours:

```bash
npm run email:templates -- https://your-shop.com
```

   Paste `supabase/templates/sign-in-code.html` into **both** "Magic link" and "Confirm sign up". Subject: `Your Suzie Pixel Studio code`. The copy in the repository was made with a placeholder address, so do run the command.
8. **Authentication, Multi-factor**: turn on authenticator apps (TOTP). Admin needs it.
9. Google sign-in, if you want it: set it up under Providers, then set `NEXT_PUBLIC_GOOGLE_SIGN_IN` to `true`.

**Advisors, Security** in Supabase lists 20 tables as "RLS enabled, no policy". That is on purpose: only the server may read those, nobody else. Anything beyond that deserves a look.

## 4. Resend (emails)

1. Add your domain and create the DNS records it shows. Wait for Verified.
2. Create a key with *sending access* only. That is `RESEND_API_KEY`.
3. `EMAIL_FROM` is what customers see: `Suzie Pixel Studio <hello@your-shop.com>`
4. Back in Supabase, **Authentication, Emails, SMTP settings**, add Resend there too: host `smtp.resend.com`, port `465`, user `resend`, password = a Resend key. Supabase's own sender only writes to your team members, so without this **no customer can sign in**. It also unlocks the templates: now go back and do step 3.7.
5. Then **Authentication, Rate limits**: a new SMTP setup starts at 30 emails an hour. Raise it before you announce anything.

## 5. Turnstile (bot check)

Cloudflare, **Turnstile**, add a widget for your domain, mode Managed. Copy both keys. In Supabase, **Authentication, Attack protection**, turn on captcha, choose Turnstile and paste the same secret.

## 6. Google Drive (the files people pay for)

The files stay private in Drive. The shop reads them with its own robot account and hands them to buyers. Customers never see a Drive link.

1. In Google Cloud, make a project and enable the **Google Drive API**.
2. Create a **service account**. No roles needed. Under Keys, add a JSON key and download it.
3. From that file: `client_email` is `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `private_key` is `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`. Keep the `\n` parts and wrap it in double quotes.
4. In Drive, make one folder for shop files and share it with that `client_email` as **Viewer**. Nothing else needs sharing.
5. Check that the files are *Restricted*. If a file is set to "anyone with the link", it is not private, whatever the shop does.

Good to know: Google Docs, Sheets and Slides cannot be delivered. Export a PDF. Canva templates and similar can be added as an outside link, but a link can be passed on, which the shop cannot stop.

## 7. R2 (product pictures)

1. Create a bucket, for example `suzie-media`. Under its settings, connect a custom domain such as `media.your-shop.com`. That address is `R2_MEDIA_PUBLIC_URL`.
2. Create an R2 API token with *Object read and write*, limited to that one bucket. You get the account ID, access key ID and secret.

This bucket is public by design. Only pictures go in it, never customer files.

## 8. Stripe, test mode

1. Stay in test mode. Copy the `sk_test_` key.
2. **Developers, Webhooks**, add `https://your-shop.com/api/webhooks/stripe` with these events:
   - `checkout.session.completed`
   - `checkout.session.async_payment_succeeded`
   - `checkout.session.async_payment_failed`
   - `checkout.session.expired`
   - `payment_intent.payment_failed`
   - `charge.refunded`
   - `charge.dispute.created`
   - `charge.dispute.closed`
3. Copy its signing secret (`whsec_`).
4. In test mode only staff can check out. Otherwise anyone who knows Stripe's test card number would get your files for free.
5. **Settings, Payment methods**: choose what to offer. The shop shows whatever is switched on here.

Worth knowing for a Malaysian account: shoppers pay in USD, SGD, MYR or EUR, and Stripe pays out in MYR, with a conversion fee on everything that isn't MYR. FPX only works for MYR, so it shows up for people paying in ringgit and nobody else. Set the rates in **Admin, Settings, Other currencies** before you launch.

## 9. First deploy

This makes the site reachable by anyone who has the address. Payments are still pretend.

```bash
npx cf auth login
```

Check everything without uploading:

```bash
npx cf deploy --dry-run --secrets-file .env.cloudflare
```

Go:

```bash
npm run cf:deploy
```

It builds, creates the cache storage, sets the values and starts the 15-minute clean-up job. Afterwards, in the Cloudflare dashboard: **Workers, suzie-pixel-studio, Domains**, add your domain.

Changed a value in `.env.cloudflare`? Deploy again.

**Optional settings** (Google Analytics, live payments, reply-to address and so on) need one extra move: take the `//` off their name in the `OPTIONAL` list in `cloudflare.config.ts`, then deploy.

**Undo a bad deploy:** Workers, suzie-pixel-studio, Deployments, pick the previous one, Rollback.

## 10. Make yourself the owner

Sign in on the live site once with your email. Then, with the real `DATABASE_URL` in `.env.local`:

```bash
npm run admin:grant -- you@example.com
```

Open `/admin`. It asks you to connect an authenticator app the first time.

In **Settings**: contact email (the contact form stays off until it's there), time zone, homepage title. The Connections list should show no "missing". Press **Send me a test email**.

## 11. Fill the shop

[Moving from Etsy](03-moving-from-etsy.md) for the listings, [Running the shop](02-running-the-shop.md) for the rest.

## 12. Test with the real services

These parts could only be tested with stand-ins so far. Go through all of it in Stripe test mode. Buying, declining and refunding already passed against Stripe from a local computer ([test report](06-test-report.md#on-the-real-stripe-in-test-mode)). Do them again here, because now Stripe has to reach your site by itself:

- ☐ Sign in with an address that isn't yours. Code arrives, looks right, works
- ☐ Buy with card `4242 4242 4242 4242`. Order shows as paid, email arrives, download opens
- ☐ Card `4000 0000 0000 0002` is declined, and nothing unlocks
- ☐ Refund it from admin. The download closes
- ☐ Buy a bundle. Every printable inside shows up in My downloads
- ☐ Turn off sharing on one Drive file and try to download. You get a clear message, and Digital files in admin flags it
- ☐ Upload a picture in admin and see it in the shop
- ☐ Send the contact form
- ☐ In Cloudflare, the scheduled job ran without errors
- ☐ Your own phone, not just a computer

Largest file: download the biggest PDF you sell, on a slow connection.

## 13. Legal

Terms, privacy, refund and license pages are **drafts** written to match how the shop works. They are not legal advice. Have them checked for Malaysia and for the places you sell to. Same for tax: `STRIPE_AUTOMATIC_TAX` stays off until you know where you need to register.

## 14. Real money

Only when step 12 is done.

1. In Stripe, **Settings, Business**: set the public business name, support email and the name on card statements. Buyers who don't recognise a charge dispute it.
2. In live mode, create a **new** webhook: same address, same events as step 8.
3. Save the live key as `STRIPE_LIVE_SECRET_KEY` and the new signing secret as `STRIPE_LIVE_WEBHOOK_SECRET`. Leave the test pair where it is. On Cloudflare, also take the `//` off those two names in `cloudflare.config.ts`.
4. Deploy. Nothing changes for customers yet.
5. **Admin, Settings, Payments**: tick the box and press **Turn on live payments**. The shop first checks with Stripe that the key works and the webhook is there. If something is off, it stays on test and tells you what.
6. Buy something cheap with your own card, refund it.

Want to pause sales? The same place has **Switch to test mode**. Customers then see "not taking payments yet" and keep their bags. Refunds of real orders still work. Only owners can use the switch, and every change is logged.

## After launch

- **Google Search Console** and **Pinterest**: put the codes in `GOOGLE_SITE_VERIFICATION` and `PINTEREST_SITE_VERIFICATION`, deploy, verify, submit `https://your-shop.com/sitemap.xml`.
- **Google Analytics**: set `NEXT_PUBLIC_GA_ID`. It loads only for visitors who accept. For refunds, add `GA_API_SECRET`. The Analytics page in admin works without any of this.
- **Backups**: see [How it works](05-how-it-works.md#backups).

## If Cloudflare gives you trouble

The Cloudflare build uses `vinext`, which is young and marked beta by its makers. The project is also a normal Next.js app (`npm run build`, `npm start`), so it can move to any Node 22 host with the same settings. Then you need one more thing: something that calls `POST /api/cron/reconcile` every 15 minutes with the header `Authorization: Bearer <CRON_SECRET>`.
