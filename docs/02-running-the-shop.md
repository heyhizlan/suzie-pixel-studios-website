# Running the shop

Everything is at `/admin`. Sign in the same way customers do, then confirm with your authenticator app.

## Add a printable

1. **Products, New product.** Name, price, category. It starts as a draft, so nobody sees it.
2. **Pictures.** Drop them in. The first one is the cover. Any shape works: the shop never crops or stretches your artwork, it puts a soft color behind it. For each picture you can pick that color, or choose *Fill the frame* if you want it edge to edge.
3. **Description for people who cannot see it.** One plain sentence. Helps screen readers and Google.
4. **Customer files.** Paste the Google Drive link of the file. The shop checks it right away and tells you if it can't open it.
5. **Details buyers look for.** Format, size, pages, ages. These fill the filters, so keep the wording the same between products.
6. **Status: Published.** Or Scheduled, with a date in your time zone.

*See it in the shop* shows a preview before anyone else can.

## Update a file

Add the new version under Customer files. Everyone who already bought it gets the new one. Keep the old version in Drive until you've checked the new one opens.

## Prices in other currencies

Shoppers see and pay in USD, SGD, MYR or EUR. The shop goes by the country they visit from, and they can switch at the bottom of any page or in the phone menu. Everyone else gets USD.

- **Settings, Other currencies** holds the rates. They don't update by themselves. Empty a rate and that currency is gone from the shop.
- Converted prices are rounded to the nearest half: $4.50 becomes RM18.50.
- Want an exact price? Open the product, **Prices in other currencies**, type it. It stays put when a rate changes.
- Sales, discount codes and minimum spends follow along by themselves.
- Orders and refunds stay in the currency that was paid. Reports turn everything into USD with the rate of that day.

## Sales

Set a sale price with an optional start and end. The old price shows crossed out, and it ends on its own.

**Discounts** makes codes, or automatic ones (for example $3 off over $25). One discount per order: whichever saves the customer most.

## Bundles

Make the single printables first, then **Bundles** and tick what goes in. The shop works out what people save. Someone who bought a bundle keeps what was in it that day, even if you change it later.

The covers of the first 16 live in `public/covers` and were drawn from the listing pictures with `scripts/build-bundle-covers.mjs`. The Everything Bundle does not grow by itself: new printables have to be ticked.

## Orders

- **Paid**: done, nothing for you to do. Downloads unlock by themselves.
- **Pending**: they opened the payment page and haven't finished. It closes by itself after about half an hour.
- **Needs a look**: open it, the reason is on the page.

Someone says they paid and can't download? Open the order and press **Check with Stripe**. If the payment is real, it unlocks on the spot.

Email got lost? **Send confirmation again.**

## Refunds

Open the order, **Refund this order**. The money goes back through Stripe and the downloads close. Give back only part of the amount and they keep the files.

## Customers

You can see what they own, **give them a printable** for free (a swap, a thank you), or delete their account when they ask. Order records stay for bookkeeping.

Only owners can export the customer list. Only write to people who said yes to emails.

## Digital files

Every file in one list, broken ones first. Worth a look once a month: press **Check the next 25** and go through them.

## Freebies

They run themselves. On the 1st of each month, in the store's time zone, the shop draws four printables at random and makes the personal license free until the month ends. A fifth one is the mystery: it stays hidden until the 15th. Nothing repeats until everything had a turn, and printables with a file go first.

Whoever claims one keeps it. Afterwards it goes back to its normal price by itself. Don't want a pick? Unpublish it and the shop draws another. Anything priced at 0 is listed as always free.

## Homepage

Turn sections on or off, change the order, the words, the featured printables and the colors. Changes show within a couple of minutes.

## Reviews

Only people who bought something can write one, and nothing shows until you approve it. Until there are real reviews, the shop shows none. Please keep it that way.

## Pages and guides

About, questions, policies and the printing guides. You can write and preview, nothing breaks. If you change what you promise in a policy, change how you run things too.

## Analytics

Visits, sales, what people searched for and didn't find. That last one is your to-do list for new printables. It counts without cookies, so numbers are close, not exact.

## Letting someone help

**Settings, People who can help.** They sign in to the shop once first.

| | Orders, customers, reviews | Products, homepage, refunds | Settings, customer export |
| --- | --- | --- | --- |
| Support | yes | no | no |
| Manager | yes | yes | no |
| Owner | yes | yes | yes |

**Who changed what** keeps a log.

## When something is off

| You see | Do this |
| --- | --- |
| "Google Drive cannot find this file" | Share the folder with the robot account again, or paste the new link |
| "This is a Google Doc" | Export it as PDF, use that |
| Emails waiting in Settings, Health | **Send waiting emails again**. Still stuck? Check Resend |
| "Payments are not switched on yet" at checkout | Stripe keys are missing. Launch guide, step 8 |
| "The shop is not taking payments yet" at checkout | The shop is on test. Admin, Settings, Payments |
| A customer hit the download limit | It resets on its own. Raise it in Settings if it keeps happening |
| Lost your authenticator phone | Remove the factor for your user in Supabase, Authentication, Users, then set it up again |
