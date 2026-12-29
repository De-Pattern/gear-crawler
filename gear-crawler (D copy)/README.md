# Gear Crawler

## Install
1. Unzip `gear-crawler.zip`. Put the `gear-crawler` folder somewhere permanent, such as Documents.
2. In Chrome, go to `chrome://extensions` and turn on **Developer mode** (top right).
3. Choose **Load unpacked** and pick the `gear-crawler` folder, the one with `manifest.json` in it.
4. Click the puzzle piece next to the address bar and pin Gear Crawler so you can see its badge.

## Updating
Replace the files inside the same `gear-crawler` folder, then press the reload arrow on Gear Crawler's card in `chrome://extensions`. Alerts and settings are kept as long as the folder stays where it is.

## Searching
- Each field takes words, `"exact phrases"` and `-minus` words. Minus words apply to the whole search.
- Each field has a logic dropdown: includes, does not include, title includes, title does not include, title starts with, title is, title is not. Exclusions apply to the whole search.
- Condition has is / is not. Price has is, is not, at most, at least, between and not between.
- “Hide parts-only listings on eBay” drops anything eBay marks as Parts Only, or whose title says for parts, not working, as-is or broken. For every site, use Condition is not For parts or broken.
- OR joins a field to the one above it: elektron AND digitone OR syntakt means elektron and (digitone or syntakt).
- SH101, SH-101 and SH 101 all match each other, and so do MK2 and MKII. Quotes turn off the MKII matching.

## Where results come from
- **In the list:** Craigslist (local and nationwide), Reverb, Goodwill, OfferUp, 21 synth shops, and eBay through a background tab that closes itself.
- **Buttons:** Facebook Marketplace, group posts and your groups, Discord, Google, Gear Exchange and others. Matching listings on Facebook, eBay and Gear Exchange pages you open are added to the list.

## Alerts
They run while Chrome is open. They cover the sites in the list, except that eBay needs a free key or the background-tab setting. Facebook and Gear Exchange are only checked when you open their pages.

Keys, alerts and settings stay in this browser. Searches go straight to each site.

Lettering is Geist and Geist Pixel by Vercel, under the SIL Open Font License (see `fonts/OFL.txt`).
