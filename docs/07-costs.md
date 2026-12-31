# Costs

Estimates from the providers' public pages, checked December 2026. Prices move, so look before you subscribe. USD unless noted. Nothing has been bought or subscribed to.

## Each month

| | Starting out | A busy shop |
| --- | --- | --- |
| Cloudflare Workers | $5 | $5 to 10 |
| Supabase | $25 (Pro) | $25 to 50 |
| Resend | $0, up to 3,000 emails, 100 a day | $20, up to 50,000 |
| R2 pictures | $0, up to 10 GB | $0 to 2 |
| Turnstile, Google Drive API | $0 | $0 |
| **Total** | **about $30** | **about $50 to 80** |

Plus the domain, usually $10 to 15 a year, and Google Drive storage if you're over your free space.

**Can it be cheaper?** For testing, yes: all of it runs on free plans, and the online preview runs on Railway's trial credit ($5 once, shared with your other project there, trial over around 21 January 2027). For a real shop I wouldn't. Free Supabase has no automatic backups and pauses when it's quiet for a week. Free Workers allow 10 ms of computing per request, which is tight for pages like these.

The 100-a-day email limit covers sign-in codes *and* order emails. Expect to outgrow it around 40 to 50 orders a day, or during one good launch.

## Each sale

Stripe Malaysia lists 3% + RM1.00 per card payment, 1% more for international cards and 2% more if currency is converted. Most of your buyers are abroad and pay in USD, SGD or EUR, so count on all three. Ringgit payments skip the conversion fee:

| Sale | Fee, roughly | You keep |
| --- | --- | --- |
| $4.50 | $0.50 to 0.55 | about $4.00 |
| $10.50 | $0.85 to 0.90 | about $9.60 |
| $25.00 | $1.70 to 1.80 | about $23.25 |

That assumes RM1 is somewhere around $0.22 to 0.27. The fixed RM1 bites on small sales, which is why bundles and the "$3 off over $25" nudge earn their place.

## Where the numbers come from

- [Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) and [limits](https://developers.cloudflare.com/workers/platform/limits/)
- [Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/)
- [Supabase pricing](https://supabase.com/pricing)
- [Resend pricing](https://resend.com/pricing)
- [Stripe Malaysia pricing](https://stripe.com/en-my/pricing)
