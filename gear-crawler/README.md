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
- To leave out places, use "Store is not" (Amazon, guitarcenter.com) or "Web address does not include" (reverb.com/item/123, /accessories/). Separate several with commas. Google's `-site:amazon.com` works in any field too. "Store is" does the opposite. "Leave out" on any result does it for you.
- Condition has is / is not. Price has is, is not, at most, at least, between and not between.
- “Hide parts-only listings on eBay” drops anything eBay marks as Parts Only, or whose title says for parts, not working, as-is or broken. For every site, use Condition is not For parts or broken.
- OR joins a field to the one above it: elektron AND digitone OR syntakt means elektron and (digitone or syntakt).
- SH101, SH-101 and SH 101 all match each other, and so do MK2 and MKII. Quotes turn off the MKII matching.

## Where
- **International**: everything below.
- **National (US)**: US stores and marketplaces, US Craigslist, US sellers on eBay and Reverb.
- **Local**: Craigslist, OfferUp and eBay local pickup within the distance you pick from your ZIP code (OfferUp uses its own idea of where you are).

## Where results come from
- **Asked directly**: Craigslist, Reverb, Goodwill, OfferUp and 21 synth shops.
- **Read from their search pages**: eBay and 56 stores and marketplaces. These open in background tabs, tucked into a collapsed group called Gear Crawler, and close themselves. Turn any of them off in Settings. "How deep" sets how many pages of each store are read: 1, 3 or 8.
- **Google web** adds ordinary Google results. **Google Shopping** fills in stores that are not on the list. Its page does not give direct links, so those rows open a search for the item at that store.
- **Long & McQuade** shows only the newest used gear in three categories, because its search box does not accept outside searches.
- **Buttons**: Facebook, Discord, Google and every store. Matches on Facebook and store pages you open are added to the list.
- **Add your own**: in Settings, paste the address of any store's results page for the word synth.

If a store "needs a look", open its page once, finish any check it shows, and search again.

## Alerts
They run while Chrome is open and cover the sites asked directly. Turn on "Check eBay and the stores too" in Settings to include the rest every 3 hours. Google Shopping and Facebook are never checked automatically.

Keys, alerts and settings stay in this browser. Searches go straight to each site.

Lettering is Geist and Geist Pixel by Vercel, under the SIL Open Font License (see `fonts/OFL.txt`).
