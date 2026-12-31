# Moving from Etsy

A one-time move. The shop never talks to Etsy, and Etsy never knows.

**Etsy blocked automated visits to your shop page while this was being built**, and I left it at that. So the shop holds made-up sample products, not yours. Your real listings come in here.

## 1. Get the file

Etsy, **Shop Manager, Settings, Options, Download data**, "Currently for sale listings". You get a CSV with titles, descriptions, prices, tags and picture links.

It doesn't include the files customers download, your reviews, or past orders. Etsy reviews stay on Etsy.

## 2. Import

**Admin, Import from Etsy.** Choose the file.

- Columns are matched for you.
- If the file is priced in another currency than the shop, check the exchange rate. Shoppers paying in the file's currency get exactly the Etsy price. The shop's own price is converted and rounded to the nearest half, and the other currencies follow from that.
- Long Etsy titles get a shorter suggestion. Edit any of them right there. The original is kept.
- Listings that share one title are told apart by their pictures, so every design comes in. The list marks the ones that end up with the same name.
- Descriptions lose the Etsy links, the Etsy download steps, the rows of plus signs and the search words at the end. The original is kept with the import.
- A category is guessed from the words. Check those.
- Rows with a problem say what it is. Rows already in the shop are skipped, so running the same file twice is safe.

Press import. **Everything arrives as a draft.** Nothing goes public.

If the connection drops, press the button again. It carries on where it stopped.

No admin sign-in yet? `npm run import:etsy -- listings.csv` does the same from a computer that has the shop's code. It only shows what would happen until you add `--save`. Add `--publish` as well and everything goes straight into the shop, including listings that still miss a picture or a file.

## 3. Pictures

The import page then offers to copy the pictures from the links in your CSV. It's a separate button because it's a lot of downloading, and it only touches pictures from your own file.

Already have the main pictures in a folder with an `index.csv`? `npm run import:pictures -- --save` puts each one on its product, and the button then carries on with the rest.

Better: use your original artwork where you have it. Etsy thumbnails often have big text on them that looks busy next to each other. The Pictures screen lets you mark ones to replace later.

## 4. Files

For each product, paste the Google Drive link under **Customer files**. This is the slow part with ~367 listings, so don't do them all. Start with your 30 to 50 best sellers, launch, add the rest in batches. A shop with 40 good printables looks better than one with 367 rushed ones.

## 5. Publish

Products, filter by Draft, tick, publish. The list tells you if a file is missing.

## Before you point people here

- Check the converted prices. The file has your normal Etsy prices, not sale prices.
- "Description still mentions Etsy" in the notes means the clean-up left something for you to reword.
- Etsy has rules about sending its buyers elsewhere. Read them before you put this address in Etsy messages or files.
