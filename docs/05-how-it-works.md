# How it works

For whoever opens the code next.

## The parts

| Part | Uses |
| --- | --- |
| Site and admin | Next.js 16 (App Router), React 19, TypeScript, Tailwind 4 |
| Hosting | Cloudflare Workers, built with vinext |
| Database and sign-in | Supabase (Postgres, Auth) |
| Payments | Stripe Checkout, on Stripe's own page |
| Customer files | Google Drive, private, behind the shop's own download route |
| Pictures | Cloudflare R2 |
| Emails | Resend, through an outbox table that retries |

```
src/app/(shop)     storefront, account, checkout
src/app/admin      admin
src/app/api        cart, downloads, webhooks, scheduled job
src/server         everything private: orders, pricing, storage, auth, database
src/components     shop, admin, ui
supabase/          migrations and the sign-in email
scripts/           database, artwork and email helpers
tests/             rules that must never break
```

`src/server/env.ts` is the one place that decides what is real and what is a stand-in.

## From click to download

1. The browser sends product choices, never prices. The server works out the total.
2. An order is saved as pending, then the customer goes to Stripe's page.
3. Stripe calls `/api/webhooks/stripe`. The signature is checked, the message ID is stored once, the amount and currency are compared with the order. Only then is the order paid and the library unlocked, all in one database transaction.
4. The thank-you page never unlocks anything. It only looks.
5. Before downloading, the customer names their project in My downloads. That registers a license with its own number, one per printable and project. A new project is a new registration, free of charge (`src/server/licenses.ts` is the one place to change that).
6. A download asks the database, *as that customer*, whether they own the file, then whether a license is registered. Free claims also pass a Turnstile check on every download. Paid files, gifts from the studio and Suzie+ skip it. If all is well the file streams through the shop. The Drive link never leaves the server.
7. Paid printables can also be taken in bulk: up to 25 in one ZIP, with one project name, 10 ZIPs an hour. A file that cannot be fetched is listed in a note inside the ZIP.

If a webhook goes missing, the 15-minute job asks Stripe directly and catches up.

## Rules worth keeping

- **Money is whole cents.** No decimals anywhere in the math.
- **Prices are worked out in the database**, in the shopper's currency (`src/server/currency.ts`). Cookie `sps_currency` first, then the country header, then the browser's region, then the shop's own currency. Bags hold products, not prices, so switching reprices them. Each order stores its currency and `fx_rate`, and reports divide by it.
- **Orders keep a copy** of names, prices and bundle contents from that day.
- **Two locks on customer data.** The code checks, and Postgres Row Level Security checks again. Prices, file locations, logs and settings cannot be read through Supabase's public API at all.
- **Every admin action checks the role** on the server. A test goes through all of them.
- **Stand-ins cannot reach production.** They need a localhost address, and the Cloudflare build leaves their code out entirely.
- **Inside `tx()` use only the `q` it hands you.** The local database has one connection, anything else waits forever.

Also there: a content security policy with a fresh nonce per page, same-origin checks on every write, rate limits, bot check on forms, hashed IPs, an audit log, and an authenticator app for staff.

## Database

37 tables in four migration files. Add a change as a new file with a later timestamp in `supabase/migrations`, then `npm run db:migrate`. Never edit one that already ran. It shares its history table with the Supabase CLI, so either works.

New tables need Row Level Security. A test fails if you forget.

**Hyperdrive** (Cloudflare's connection pool) is optional and not set up. If you add it, create it with caching disabled, or people may see an old order state right after paying.

## Limits to know

- Files stream through the Worker, so size isn't the issue, but Google limits how hard one file can be downloaded in a day. If you grow past that, the same screens accept private R2 storage: set `R2_FILES_BUCKET` and pick R2 when adding a file.
- Outside links (Canva templates) can be shared by whoever receives them.
- Catalog pages are cached for up to two minutes. Saving in admin clears it.
- vinext is beta. `npm run build` with plain Next.js is the way out.

## Backups

| What | How |
| --- | --- |
| Database | Supabase Pro makes daily backups, kept 7 days. **The free plan has none** |
| Your own copy | The command below, monthly, stored somewhere that isn't Supabase |
| Files | Keep originals outside the shared Drive folder too |
| Pictures | Your source artwork is the backup |
| Code | GitHub |

```bash
pg_dump "$DATABASE_URL" --format=custom --file="suzie-$(date +%F).dump"
```

Use the Session pooler address (port 5432) for this. The dump holds customer emails, so treat it like cash.

To restore: make a new Supabase project, run `pg_restore` into it, change `DATABASE_URL`, deploy. Try it once before you need it.

## If a key leaks

Make a new one at the service, put it in `.env.cloudflare`, deploy, then delete the old one. In that order, so nothing goes down.

## Working on it

```bash
npm run lint && npm run typecheck && npm test
```

To run the tests on real Postgres, point `DATABASE_URL` at a **throwaway local** database that has had `npm run db:migrate -- --plain` and `npm run db:seed-demo`. They write to it.
