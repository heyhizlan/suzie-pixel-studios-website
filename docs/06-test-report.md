# Test report

23 December 2026. Everything here ran on a production build with sample data, on one computer. Apart from the Supabase database, **no real service was connected**, so read the second half too.

## What passed

| Check | Result |
| --- | --- |
| Lint and types | no errors |
| Automated tests | 37 pass. The shop and admin ones also ran on real Postgres 16 |
| Browser run-throughs, buyer and admin | 69 of 69 |
| 13 screen widths, 320 to 2560 px, on 50 pages | no sideways scroll, cut-off text or tiny buttons |
| Accessibility scan (WCAG 2.2 AA rules), 50 pages | 0 violations |
| Links | 101 checked, none broken |
| Known holes in the packages used | 0 |
| Cloudflare build, in Cloudflare's own runtime on this computer | home, search, bag, sign-in wall, scheduled job all work |

### Your scenarios

| Scenario | Result |
| --- | --- |
| Guest adds to bag before signing in | works |
| Guest bag survives a refresh | works |
| Bag merges after signing in | works, no duplicates |
| Several products in one order | all unlock |
| Payment fails | nothing unlocks, bag is kept |
| Stripe sends the same message twice, or four times at once | one purchase, one email |
| Opening someone else's order or file | refused, by the code and by the database |
| Refund | downloads close |
| File missing in Drive | the buyer gets a clear message, admin flags the file |
| Bundle and single bought together | both owned, each once |
| Artwork in odd shapes | shown whole, never cropped |
| Very long product names | wrap cleanly |
| Search with no result | suggests other things |

### Speed

Lighthouse in the lab, on this computer. The real numbers depend on hosting and distance.

| Page | Performance | Accessibility | Best practices | SEO | Main content shows |
| --- | --- | --- | --- | --- | --- |
| Home, phone | 98 to 100 | 100 | 100 | 100 | 0.9 s |
| Shop, phone | 100 | 100 | 100 | 100 | |
| Product, phone | 99 | 100 | 100 | 100 | 1.6 s |
| Home and product, desktop | 100 | 100 | 100 | 100 | |

Nothing jumps while loading (CLS 0). INP can only be measured with real visitors.

### Security

Refused as they should be: writes from another site, unsigned payment messages, the scheduled job without its secret, downloads and exports while signed out, path tricks, redirects to other sites. No secrets in the browser files, the Cloudflare build or the git history.

### On the real Supabase project

Added 23 December 2026, Postgres 17, with two throwaway customers and everything undone afterwards.

| Check | Result |
| --- | --- |
| Tables, rules, permissions and content match the repository | identical |
| A new sign-up gets a profile | yes |
| A buyer sees their own order, payment, files list and wishlist | yes |
| Another customer sees any of it | no |
| A customer gives themselves a printable, a staff role, or edits an order | refused |
| A visitor with the public key reads orders, customers, file locations, discounts or settings | refused |
| Draft products | hidden |
| Supabase's own security check | no warnings. 20 notes about server-only tables, which is intended |

Checked again 31 December 2026, after the project had paused and was woken up:

| Check | Result |
| --- | --- |
| All four migrations are in. Columns, constraints, indexes, access rules and triggers match the repository | yes |
| Security check | same as before |
| A visitor with the public key reads products, orders, customers, file locations or settings | refused |
| The shop's sign-in page, running locally, talks to the real Supabase sign-in | yes |
| An address that cannot exist | refused. The shop blamed "the code" for it, which made no sense. Fixed |
| A wrong code | refused |
| A made-up order, using the shop's database steps by hand: bag, order, paid, download unlocked, refund, download closed. Undone afterwards | works |
| That order: seen by its buyer, hidden from another customer, editing it | yes, yes, refused |

Then the shop itself ran on the hosted database, in development mode on a Mac in Malaysia, through the transaction pooler. Two made-up customers and one product, all deleted afterwards. Row counts matched before and after.

| Check | Result |
| --- | --- |
| Home, shop, category, product, search and "not found" pages | work |
| Private pages while signed out | sent to the login page |
| Customer session from the real Supabase sign-in, own account, sign-out | works. The one-time codes were placed in the database, not emailed |
| Bag, checkout, paid order, file download | works, with the built-in demo payment and a sample PDF |
| Another customer opens that order, receipt or file | refused |
| Twelve requests at once | no database or pooler errors |
| Speed | slow from there: bag about 3 s, confirming a payment about 8 s. Probably the distance to US East. Not confirmed, so **measure it again on the first deploy** |

## What has not been tested

No credentials, so none of these has met the real thing:

| Service | What was done instead |
| --- | --- |
| Stripe | Every request checked against Stripe's published API description, offline, with fake keys. Real signature checks on made-up messages. No real checkout page, card or refund |
| Supabase sign-in | Real sessions work, see above. Not run: the emailed code, the code form with a correct code, the welcome email, moving a visitor's bag into their account, and the authenticator app. They need the email sender |
| Google Drive | A stand-in that checks the sign-in signature. No real folder or file |
| R2 | Pictures saved to disk instead |
| Resend | Emails written to a local mailbox |
| Turnstile, Google sign-in, Google Analytics | Not run |
| A real Cloudflare deploy | Dry run only |

Also not done: a screen reader session with a real person, real phones, Safari and Firefox (checks used Chromium), heavy traffic, and a real Etsy export (the importer was tested with a file in the same layout).

Step 12 of the [launch guide](01-launch-guide.md#12-test-with-the-real-services) covers the real-service part.
