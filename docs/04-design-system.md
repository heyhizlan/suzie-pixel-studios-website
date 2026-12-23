# Design system

**The idea: straight off the printer.** Quiet pages, loud artwork. Your printables and the die-cut stickers carry the color, everything else stays out of the way. The small square, the pixel, shows up as list bullets, gallery dots and the dot on the i.

Everything lives in `src/app/globals.css`.

## Color

70% white and off-white, 20% soft tints, 10% loud.

| Name | Hex | For |
| --- | --- | --- |
| Cobalt | `#2447F5` | Buttons, links, footer |
| Ink | `#10194B` | Headlines |
| Butter | `#FFD84D` | One highlight per page |
| Coral | `#FF5946` | Small marks only, never small text |
| Brick | `#C02F1E` | Errors. Coral, darkened until it's readable |
| Peri, pink, mint, peach, lavender | `#E3E8FF` `#FFDCE6` `#DDF3E5` `#FFE3CF` `#EADFFF` | Behind artwork |
| Text, muted, line | `#11183D` `#61657A` `#E8E9EF` | Reading, details, dividers |

## Type

- **Bricolage Grotesque** 700 and 800: headlines and prices. Tight.
- **Plus Jakarta Sans** 400 to 700: everything you read.
- **Caveat**: a handwritten note now and then. Not for anything important.

Fonts are served from the shop itself. The display file only holds the weights used, so don't ask for 400. To rebuild the logo or files see `scripts/`.

Sizes grow with the screen: `t-hero`, `t-h1`, `t-h2`, `t-h3`.

## Shape and space

8px steps. Corners around 10px on pictures and buttons, nothing pill-shaped. Lines and shadows only where they do a job.

## Artwork

Product pictures sit in a 5:4 frame and are always shown whole. Never stretched, never cropped unless you ask for it on that picture.

## Stickers

Nineteen, drawn for this shop, in `public/stickers`. Edit the shapes in `scripts/build-stickers.mjs`, then `npm run art:stickers`. One or two per screen. More than that is a sticker sheet.

## Swapping the logo

The current wordmark is a placeholder. Replace these in `public/brand`, same names:

| File | Used for |
| --- | --- |
| `logo.svg` | Header, Google's info about the shop |
| `logo-white.svg` | Footer |
| `mark.svg` | Spare square mark, for social profiles |
| `apple-touch-icon.png` | Phone home screen, 180 × 180 |
| `share.png` | Link previews, 1200 × 630 |

And `public/icon.svg` for the browser tab. If the new logo has other proportions, change `width` and `height` in `src/components/ui/logo.tsx`.

## Motion

Things move when you touch them, briefly. Visitors who ask for less motion get none.

## Words

Short. Say what the button does. No hype, no countdowns, no "only 3 left" for a PDF.
