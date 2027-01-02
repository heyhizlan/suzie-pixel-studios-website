# Design system

**The idea: a sticker sheet on warm paper.** Light pastels, thick ink outlines, oversized rounded type. Violet is the signature. Your printables stay the loudest thing on the page.

Everything lives in `src/app/globals.css`. Colors, fonts, shadows and corners are named once at the top, so changing a value there changes it across the shop and the admin.

## Color

| Name | Hex | For |
| --- | --- | --- |
| Violet | `#8E70F9` | The signature. Hero, page headers, footer, sign-in |
| Pale violet | `#EEE9FF` | Notes and hover |
| Violet | `#8E70F9` | Small marks only: the pixel, underlines, ticked boxes. Never text |
| Cream | `#FFFCF8` | The page itself |
| Beige | `#F6EDDC` | Behind artwork, admin menu |
| Ink | `#211933` | Headlines, outlines, solid shadows |
| Butter | `#FFE7A0` | Main buttons, one highlight section |
| Sky, mint, pink, lavender | `#C5D6FF` `#D2F0CB` `#FFD6E0` `#E2D8FC` | Stickers, badges, the odd section |
| Text, muted, line | `#30293F` `#645E70` `#E5DFF0` | Reading, details, dividers |
| Rust, brick, leaf | `#5933B9` `#B3261E` `#1F6B37` | Hover text, errors, good news |

Text on a pastel is always ink. White text on a pastel is not readable.

## Type

- **Momo Trust Display**: headlines. Tight, one weight.
- **Google Sans** 400 to 700: everything you read.
- **Yellowtail**: handwritten. The main hero button and the starburst badges, nothing else.

Fonts are served from the shop itself. Sizes grow with the screen: `t-hero`, `t-h1`, `t-h2`, `t-h3`.

## Shape

- Outlines are 2 to 3 px ink. Shadows are solid ink with no blur and always fall straight down, never to the side: `shadow-small`, `shadow-medium`, `shadow-large`.
- Buttons are pills standing on a solid shadow, and get pushed into it. `btn-primary` once per view, `btn-ink` (lavender) on colored sections, `btn-outline` for the second choice.
- `panel` is an outlined box, `thumb` a product picture. Not everything needs a box: product names, reviews and long text sit straight on the paper.
- `grid-paper` is the violet gradient grid, `wave-t` and `wave-b` the wavy edges. Leave cream between two patterned sections.

## Artwork

Product pictures use borderless frames. Card images sit in a 5:4 frame and are always shown whole. Never stretched, never cropped unless you ask for it on that picture.

## Stickers

A white vinyl edge, no black outline, and a soft blurred shadow (`.sticker` in `globals.css`). Solid ink shadows are for buttons, cards and panels only.

Twenty, drawn for this shop, in `public/stickers`. The new one is **Pip**, a walking pixel with a cursor, who lives in the footer. Edit the shapes in `scripts/build-stickers.mjs`, then `npm run art:stickers`. The starburst and the ticket are in `src/components/ui/doodles.tsx`. One or two per screen. More than that is a sticker sheet.

## Swapping the logo

Use the supplied Suzie Pixel master files in `public/brand`.

| File | Used for |
| --- | --- |
| `logo.svg` | Header, Google's info about the shop |
| `wordmark.svg` | Footer |
| `mark.svg` | Violet S mark |
| `apple-touch-icon.png` | Phone home screen, 180 × 180 |
| `share.png` | Link previews, 1200 × 630 |

The browser tab uses `public/icon.svg`. Keep the supplied SVG proportions when updating the files.

## Motion

Things move when you touch them, briefly. Visitors who ask for less motion get none.

## Words

Short. Say what the button does. No hype, no "only 3 left" for a PDF. The one countdown is the mystery freebie, and it runs to a real date that is the same for everyone.

## On a phone

Short pages that still show the products. Below 640 px:

- `shelf` turns a product row into one you swipe sideways. `shelf-2` stacks two rows. Every product stays on the page, the cut-off card says there is more. Listings keep the two-column grid.
- `phone-fold` folds the footer links and longer answers. From tablet up it is always open.
- Product names get the full width of a narrow card, with the button beside the price.
- A product page leads with what the buyer receives. Every other `## ` part of the description becomes a fold, on all screens (`src/lib/describe.ts`).
- Section gaps are about half of the desktop ones.

## Floating nav

The header is a cream pill with an ink outline that stays in view while scrolling. It floats over the page: `main` is padded by `--nav`, and a section that starts a page with colour takes `under-nav`, so its colour runs up behind the pill. Shop all expands the pill in place. The links stay still while the bottom edge moves. Guests can register for monthly freebies, and signed-in members can browse them directly.
