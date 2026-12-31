# Suzie Pixel Studio

The shop. Printables for classrooms and celebrations, sold direct: storefront, customer library, admin, payments and private file delivery in one project.

**Status:** built and tested. The real listings are online for a look, hidden from search engines and not selling yet ([about that](#the-online-preview)). [What still needs you](docs/01-launch-guide.md#checklist).

## Look at it now

You need Node 22 or newer. No accounts, no keys.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000. The first start takes a little longer while it builds a sample shop.

| Try | How |
| --- | --- |
| Be a customer | Sign in as `maya@example.com` |
| Be the owner | Sign in as `owner@example.com`, then open `/admin` |
| Get the sign-in code | http://localhost:3000/dev/mailbox (every "sent" email lands here) |
| Pay | Checkout opens a pretend payment page with buttons for success, failure and refund |
| Start over | Stop the server, then `npm run demo:reset` |

The sample products, prices and pictures are made up for this build. They are not your Etsy listings.

## The online preview

https://shop-production-4b03b0a0.up.railway.app shows the real listings from the Supabase database, open to anyone with the link. It runs on Railway's free credit. There are no samples on it.

- The admin asks for a password first, then for its own sign-in. The password is the `PREVIEW_PASSWORD` variable of the `shop` service in Railway's `suzie-preview` project. Change it there and the old one stops working.
- It sleeps when nobody visits, so the first page can take a few seconds. Edits in the admin are real and stay.
- `preview/server.mjs` sits in front of the shop. Every page tells search engines not to list it. It never passes Stripe keys on, so nobody can pay there.
- It needs `DATABASE_URL`, `R2_MEDIA_PUBLIC_URL`, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` as Railway variables, with the same values as `.env.local`.
- Every push to the branch it follows updates it.

## The guides

| Read | When |
| --- | --- |
| [Launch guide](docs/01-launch-guide.md) | Connecting the real services, step by step, with the checklist |
| [Running the shop](docs/02-running-the-shop.md) | Day to day: products, files, orders, refunds. No tech needed |
| [Moving from Etsy](docs/03-moving-from-etsy.md) | Bringing the listings over with a CSV |
| [Design system](docs/04-design-system.md) | Color, type, stickers, logo swap |
| [How it works](docs/05-how-it-works.md) | For whoever touches the code. Security, database, backups |
| [Test report](docs/06-test-report.md) | What was tested, what was not |
| [Costs](docs/07-costs.md) | Monthly bill estimate |

## Commands

| Command | Does |
| --- | --- |
| `npm run dev` | Local shop on sample data |
| `npm run lint` / `typecheck` / `test` | Code checks |
| `npm run build` then `npm run start:demo` | The production build on sample data, on this computer only |
| `npm run db:migrate` | Creates or updates the real database. Add `-- --dry-run` to look first |
| `npm run admin:grant -- you@example.com` | Makes someone the owner |
| `npm run email:templates -- https://your-shop.com` | Rebuilds the sign-in email for Supabase |
| `npm run cf:build` / `cf:preview` | The Cloudflare build, run locally |
| `npm run cf:deploy` | Goes public. Read the launch guide first |

Settings are listed in [.env.example](.env.example). Real values never go in this repository.
