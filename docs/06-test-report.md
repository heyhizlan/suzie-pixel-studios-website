# Test report

23 December 2026. Everything here ran on a production build with sample data, on one computer. **No real service was connected**, so read the second half too.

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

## What has not been tested

No credentials, so none of these has met the real thing:

| Service | What was done instead |
| --- | --- |
| Stripe | Real signature checks on made-up messages. No real checkout page, card or refund |
| Supabase | Same database files on plain Postgres. No hosted project, no real sign-in email or authenticator app |
| Google Drive | A stand-in that checks the sign-in signature. No real folder or file |
| R2 | Pictures saved to disk instead |
| Resend | Emails written to a local mailbox |
| Turnstile, Google sign-in, Google Analytics | Not run |
| A real Cloudflare deploy | Dry run only |

Also not done: a screen reader session with a real person, real phones, Safari and Firefox (checks used Chromium), heavy traffic, and a real Etsy export (the importer was tested with a file in the same layout).

Step 12 of the [launch guide](01-launch-guide.md#12-test-with-the-real-services) covers the real-service part.
