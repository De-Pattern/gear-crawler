import { nativeQuery, plainQueries, ebayQueries, priceRange, match, compile, guessCondition, siteCondition, samePlace } from './query.js';

export const DEFAULTS = {
  zip: '15222', miles: 100, fbCity: 'pittsburgh',
  sources: { craigslist: true, reverb: true, ebay: true, goodwill: true, offerup: true, shops: true, stores: true, web: true },
  shopsOff: [], customShops: [], storesOff: [], customStores: [],
  ebayId: '', ebaySecret: '', braveKey: '',
  fbGroups: [], discords: [], extraLinks: [],
  readPages: true, notify: true, interval: 30, tabAlerts: false,
};

export const SHOPS = [
  ['noisebug', 'Noisebug', 'https://www.noisebug.net', 'shopify', 'USD'],
  ['ctrlmod', 'Control', 'https://www.ctrl-mod.com', 'shopify', 'USD'],
  ['detroit', 'Detroit Modular', 'https://www.detroitmodular.com', 'shopify', 'USD'],
  ['nightlife', 'Nightlife Electronics', 'https://nightlife-electronics.com', 'shopify', 'CAD'],
  ['robotspeak', 'Robotspeak', 'https://www.robotspeak.com', 'shopify', 'USD'],
  ['maindrag', 'Main Drag Music', 'https://www.maindragmusic.com', 'shopify', 'USD'],
  ['bigcity', 'Big City Music', 'https://www.bigcitymusic.com', 'shopify', 'USD'],
  ['vintageking', 'Vintage King', 'https://www.vintageking.com', 'shopify', 'USD'],
  ['tonetweakers', 'Tone Tweakers', 'https://www.tonetweakers.com', 'shopify', 'USD'],
  ['rogueretro', 'Rogue Retro', 'https://www.rogueretro.com', 'shopify', 'USD'],
  ['cme', 'Chicago Music Exchange', 'https://www.chicagomusicexchange.com', 'shopify', 'USD'],
  ['alto', 'Alto Music', 'https://www.altomusic.com', 'shopify', 'USD'],
  ['synthpalace', 'Synth Palace', 'https://www.synthpalace.com', 'shopify', 'USD'],
  ['rosen', 'Rosen Sound', 'https://www.rosensound.com', 'shopify', 'USD'],
  ['moogaudio', 'Moog Audio', 'https://www.moogaudio.com', 'shopify', 'CAD'],
  ['soundgas', 'Soundgas', 'https://soundgas.com', 'shopify', 'GBP'],
  ['kmr', 'KMR Audio', 'https://www.kmraudio.com', 'shopify', 'GBP'],
  ['rubadub', 'Rubadub', 'https://www.rubadub.co.uk', 'shopify', 'GBP'],
  ['elevator', 'Elevator Sound', 'https://www.elevatorsound.com', 'woo', 'GBP'],
  ['postmodular', 'Postmodular', 'https://postmodular.co.uk', 'woo', 'GBP'],
  ['thonk', 'Thonk', 'https://www.thonk.co.uk', 'woo', 'GBP'],
].map(([id, name, base, kind, currency]) => ({ id, name, base, kind, currency }));

// Stores read from their own search page. q goes in the address; kind says what an
// unlabelled listing is: 'store' sells new unless it says used.
export const STORES = [
  // United States
  ['gearexchange', 'Gear Exchange', 'us', 'used', 'https://www.sweetwater.com/used/listings?query={q}'],
  ['guitarcenter.com', 'Guitar Center', 'us', 'store', 'https://www.guitarcenter.com/search?Ntt={q}'],
  ['musiciansfriend.com', "Musician's Friend", 'us', 'store', 'https://www.musiciansfriend.com/search?sB=r&Ntt={q}'],
  ['gshop', 'Google Shopping', 'us', 'store', 'https://www.google.com/search?udm=28&q={q}'],
  ['gweb', 'Google web', 'us', 'web', 'https://www.google.com/search?q={q}%20for%20sale'],
  ['musicgoround.com', 'Music Go Round', 'us', 'used', 'https://musicgoround.com/search.php?search_query={q}'],
  ['sweetwater.com', 'Sweetwater', 'us', 'store', 'https://www.sweetwater.com/store/search?s={q}'],
  ['zzounds.com', 'zZounds', 'us', 'store', 'https://www.zzounds.com/a--/search?q={q}'],
  ['americanmusical.com', 'American Musical Supply', 'us', 'store', 'https://www.americanmusical.com/catalogsearch/result/?q={q}'],
  ['perfectcircuit.com', 'Perfect Circuit', 'us', 'store', 'https://www.perfectcircuit.com/catalogsearch/result/?q={q}'],
  ['proaudiostar.com', 'ProAudioStar', 'us', 'store', 'https://www.proaudiostar.com/search?q={q}'],
  ['bhphotovideo.com', 'B&H', 'us', 'store', 'https://www.bhphotovideo.com/c/search?q={q}'],
  ['kraftmusic.com', 'Kraft Music', 'us', 'store', 'https://www.kraftmusic.com/search?q={q}'],
  ['russomusic.com', 'Russo Music', 'us', 'store', 'https://www.russomusic.com/search?q={q}'],
  ['chucklevins.com', "Chuck Levin's", 'us', 'store', 'https://www.chucklevins.com/search?q={q}'],
  ['creamcitymusic.com', 'Cream City Music', 'us', 'store', 'https://www.creamcitymusic.com/search.php?search_query={q}'],
  ['elderly.com', 'Elderly Instruments', 'us', 'store', 'https://www.elderly.com/search?q={q}'],
  ['austinbazaar.com', 'Austin Bazaar', 'us', 'store', 'https://austinbazaar.com/search?q={q}'],
  ['jrrshop.com', 'JRR Shop', 'us', 'store', 'https://www.jrrshop.com/catalogsearch/result/?q={q}'],
  ['hermesmusic.com', 'Hermes Music', 'us', 'store', 'https://www.hermesmusic.com/search?q={q}'],
  ['amazon.com', 'Amazon', 'us', 'store', 'https://www.amazon.com/s?k={q}'],
  ['mercari.com', 'Mercari', 'us', 'market', 'https://www.mercari.com/search/?keyword={q}'],
  ['vinted.com', 'Vinted', 'us', 'used', 'https://www.vinted.com/catalog?search_text={q}'],
  ['hibid.com', 'HiBid auctions', 'us', 'used', 'https://hibid.com/lots?q={q}'],
  ['propertyroom.com', 'PropertyRoom (police auctions)', 'us', 'used', 'https://www.propertyroom.com/s/{-q}'],
  // Canada
  ['long-mcquade.com', 'Long & McQuade used', 'world', 'used', ['https://www.long-mcquade.com/GearHunter/keyboards/', 'https://www.long-mcquade.com/GearHunter/pro-audio/', 'https://www.long-mcquade.com/GearHunter/guitars/'], 'CAD'],
  ['kijiji.ca', 'Kijiji (Canada)', 'world', 'market', 'https://www.kijiji.ca/b-canada/{-q}/k0l0', 'CAD'],
  ['economik.com', 'Studio Economik (Canada)', 'world', 'store', 'https://www.economik.com/search?q={q}', 'CAD'],
  // United Kingdom
  ['juno.co.uk', 'Juno (UK)', 'world', 'store', 'https://www.juno.co.uk/search/?q%5Ball%5D%5B%5D={q}', 'GBP'],
  ['gear4music.com', 'Gear4music (UK)', 'world', 'store', 'https://www.gear4music.com/search/?str_search_phrase={q}', 'GBP'],
  ['andertons.co.uk', 'Andertons (UK)', 'world', 'store', 'https://www.andertons.co.uk/search.php?search_query={q}', 'GBP'],
  ['guitarguitar.co.uk', 'guitarguitar (UK)', 'world', 'store', 'https://www.guitarguitar.co.uk/search/?Query={q}', 'GBP'],
  ['signalsounds.com', 'Signal Sounds (UK)', 'world', 'store', 'https://www.signalsounds.com/search.php?search_query={q}', 'GBP'],
  ['bonnersmusic.co.uk', 'Bonners (UK)', 'world', 'store', 'https://www.bonnersmusic.co.uk/search?q={q}', 'GBP'],
  ['gumtree.com', 'Gumtree (UK)', 'world', 'market', 'https://www.gumtree.com/search?search_category=all&q={q}', 'GBP'],
  ['cashconverters.co.uk', 'Cash Converters (UK)', 'world', 'used', 'https://www.cashconverters.co.uk/search-results?Sort=default&query={q}', 'GBP'],
  // Europe
  ['thomannmusic.com', 'Thomann', 'world', 'store', 'https://www.thomannmusic.com/search_dir.html?sw={q}'],
  ['schneidersladen.de', 'SchneidersLaden (Berlin)', 'world', 'store', 'https://schneidersladen.de/en/search?search={q}', 'EUR'],
  ['escapefromnoise.com', 'Escape from Noise (Sweden)', 'world', 'store', 'https://www.escapefromnoise.com/en/search?q={q}', 'EUR'],
  ['session.de', 'Session (Germany)', 'world', 'store', 'https://www.session.de/en/search?search={q}', 'EUR'],
  ['kleinanzeigen.de', 'Kleinanzeigen (Germany)', 'world', 'market', 'https://www.kleinanzeigen.de/s-{-q}/k0', 'EUR'],
  ['willhaben.at', 'Willhaben (Austria)', 'world', 'market', 'https://www.willhaben.at/iad/kaufen-und-verkaufen/marktplatz?keyword={q}', 'EUR'],
  ['marktplaats.nl', 'Marktplaats (Netherlands)', 'world', 'market', 'https://www.marktplaats.nl/q/{-q}/', 'EUR'],
  ['2dehands.be', '2dehands (Belgium)', 'world', 'market', 'https://www.2dehands.be/q/{-q}/', 'EUR'],
  ['en.audiofanzine.com', 'Audiofanzine classifieds (France)', 'world', 'used', 'https://en.audiofanzine.com/classifieds/?q={q}', 'EUR'],
  ['mercatinomusicale.com', 'Mercatino Musicale (Italy)', 'world', 'market', 'https://www.mercatinomusicale.com/ann/search.asp?kw={q}', 'EUR'],
  ['blocket.se', 'Blocket (Sweden)', 'world', 'market', 'https://www.blocket.se/recommerce/forsale/search?q={q}', 'SEK'],
  ['finn.no', 'FINN (Norway)', 'world', 'market', 'https://www.finn.no/recommerce/forsale/search?q={q}', 'NOK'],
  ['dba.dk', 'DBA (Denmark)', 'world', 'market', 'https://www.dba.dk/recommerce/forsale/search?q={q}', 'DKK'],
  ['tori.fi', 'Tori (Finland)', 'world', 'market', 'https://www.tori.fi/recommerce/forsale/search?q={q}', 'EUR'],
  ['olx.pl', 'OLX (Poland)', 'world', 'market', 'https://www.olx.pl/oferty/q-{-q}/', 'PLN'],
  ['hifishark.com', 'HiFi Shark (worldwide)', 'world', 'used', 'https://www.hifishark.com/search?q={q}'],
  // Japan and Australia
  ['buyee.jp', 'Yahoo Japan auctions (Buyee)', 'world', 'used', 'https://buyee.jp/item/search/query/{q}', 'JPY'],
  ['jp.mercari.com', 'Mercari Japan', 'world', 'used', 'https://jp.mercari.com/search?keyword={q}&status=on_sale', 'JPY'],
  ['netmall.hardoff.co.jp', 'Hard Off (Japan)', 'world', 'used', 'https://netmall.hardoff.co.jp/search/?q={q}', 'JPY'],
  ['billyhydemusic.com.au', 'Billy Hyde (Australia)', 'world', 'store', 'https://billyhydemusic.com.au/search?q={q}', 'AUD'],
  ['scarlettmusic.com.au', 'Scarlett Music (Australia)', 'world', 'store', 'https://www.scarlettmusic.com.au/search?q={q}', 'AUD'],
].map(([id, name, area, kind, url, cur]) => ({ id, name, area, kind, url, cur }));
const allStores = s => [...STORES, ...(s?.customStores || [])];
const fill = (url, text) => url.replace('{q}', encodeURIComponent(text)).replace('{-q}', encodeURIComponent(text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-')));
export const storeUrl = (st, text) => fill([].concat(st.url)[0], text);

export const SOURCE_NAMES = {
  ...Object.fromEntries(STORES.map(x => [x.id, x.name])),
  craigslist: 'Craigslist', reverb: 'Reverb', ebay: 'eBay', goodwill: 'Goodwill',
  offerup: 'OfferUp', shops: 'Synth shops', web: 'Web', facebook: 'Facebook',
};

/* ---------- helpers ---------- */

export class SourceError extends Error {
  constructor(message, url) { super(message); this.url = url; }
}
async function get(url, opts = {}, type = 'json', again = true) {
  let r;
  try { r = await fetch(url, { credentials: 'omit', ...opts, signal: AbortSignal.timeout(15000) }); }
  catch (e) { throw new SourceError(e.name === 'TimeoutError' ? 'Took too long to answer' : 'Could not be reached'); }
  if (r.status === 429) throw new SourceError('Asked us to slow down. Try again in a few minutes');
  if (r.status === 401) throw new SourceError('Key was not accepted. Check it in Settings');
  if (r.status >= 500 && again) { await new Promise(ok => setTimeout(ok, 1200)); return get(url, opts, type, false); }
  if (r.status >= 500) throw new SourceError('Is having trouble right now. Try again in a minute');
  if (!r.ok) throw new SourceError(`Refused the search (${r.status})`);
  if (type === 'text') return r.text();
  try { return await r.json(); } catch { throw new SourceError('Wants a person to check in. Open it once in a tab'); }
}

let ratesP;
const FALLBACK = { USD: 1, GBP: 0.75, EUR: 0.86, CAD: 1.38, AUD: 1.5, JPY: 150, CHF: 0.8, PLN: 3.6, SEK: 9.4, NOK: 10, DKK: 6.4, NZD: 1.7 };
export function rates() {
  return ratesP ||= (async () => {
    const store = globalThis.chrome?.storage?.local;
    const c = store && (await store.get('rates')).rates;
    if (c && Date.now() - c.at < 864e5) return c.r;
    try {
      const r = (await get('https://open.er-api.com/v6/latest/USD')).rates;
      await store?.set({ rates: { at: Date.now(), r } });
      return r;
    } catch { return c?.r || FALLBACK; }
  })();
}
export const toUSD = (amount, cur, r) =>
  amount == null || isNaN(amount) ? null : cur === 'USD' ? amount : r[cur] ? amount / r[cur] : null;

const SIGN = { USD: '$', GBP: '£', EUR: '€', CAD: 'CA$', AUD: 'A$' };
const show = (n, cur) => (n == null || isNaN(n) ? '' :
  (SIGN[cur] || cur + ' ') + n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }));
const strip = h => (h || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/&quot;/g, '"').replace(/&#0?39;|&#8217;/g, "'").replace(/&#8211;/g, '–').replace(/\s+/g, ' ').trim();
const make = (src, id, o) => ({ key: `${src}:${id}`, src, ...o });

const CURRENCY = [[/US\s?\$/, 'USD'], [/CA?\s?\$/, 'CAD'], [/AU?\s?\$/, 'AUD'], [/NZ\s?\$/, 'NZD'], [/\$/, 'USD'], [/£/, 'GBP'], [/€/, 'EUR'], [/[¥￥円]/, 'JPY'], [/CHF/, 'CHF'], [/zł/, 'PLN'], [/kr|:-/, 'SEK']];
export function parsePrice(text) {
  const num = (text || '').match(/\d[\d.,'’ \u00a0\u202f]*/)?.[0].trim();
  if (!num) return null;
  const cur = CURRENCY.find(([re]) => re.test(text))?.[1] || 'USD';
  // A last group of one or two digits is cents; every other mark just splits thousands.
  const [, whole, cents] = num.replace(/[.,]$/, '').match(/^(.*?)(?:[.,](\d{1,2}))?$/);
  return { amount: Number(whole.replace(/\D/g, '') + '.' + (cents || 0)), cur };
}

/* ---------- connectors: each returns raw items ---------- */

async function craigslistArea(q, s, miles) {
  const { min, max } = priceRange(q);
  const p = new URLSearchParams({
    searchPath: 'sss', query: nativeQuery(q, '|'), postal: s.zip, search_distance: miles,
    sort: 'date', batch: '1-0-1080-1-0', lang: 'en', cc: 'us',
  });
  if (min != null) p.set('min_price', Math.floor(min));
  if (max != null) p.set('max_price', Math.ceil(max));
  if (siteCondition(q) === 'new') p.set('condition', '10');
  if (q.titleOnly) p.set('srchType', 'T');
  const { data: d } = await get('https://sapi.craigslist.org/web/v8/postings/search/full?' + p);
  const out = [];
  // Without a match Craigslist pads the list with places outside the search; those start here.
  const items = d.items.slice(0, d.totalResultCount);
  for (const it of items) {
    const tag = n => it.find(x => Array.isArray(x) && x[0] === n)?.slice(1);
    const id = tag(13)?.[0], slug = tag(6)?.[0], title = it[it.length - 1];
    if (!id || typeof title !== 'string') continue;
    const [loc, , ] = String(it[4]).split('~');
    const [li, di] = loc.split(':').map(Number);
    const area = d.decode.locations[li]?.[1] || '', place = d.decode.locationDescriptions[di] || '';
    const img = tag(4)?.[0]?.replace(/^\d+:/, '');
    out.push(make('craigslist', id, {
      title, url: `https://www.craigslist.org/view/d/${slug || 'item'}/${id}`,
      img: img && `https://images.craigslist.org/${img}_300x300.jpg`,
      amount: it[3] > 0 ? it[3] : null, cur: d.areas[d.decode.locations[li]?.[0]]?.currency || 'USD', cond: siteCondition(q) === 'new' ? 'new' : null,
      place: place && area && !tokensOverlap(place, area) ? `${place} (${area})` : place || area,
      posted: (d.decode.minPostedDate + it[1]) * 1000, siteMatched: true,
      dupe: `${title}|${it[3]}`,
    }));
  }
  return { items: out, total: d.totalResultCount };
}
const tokensOverlap = (a, b) => a.toLowerCase().replace(/[^a-z]/g, '').includes(b.toLowerCase());

async function craigslist(q, s) {
  const local = await craigslistArea(q, s, q.miles || s.miles);
  local.items.forEach(i => (i.local = true));
  if (q.area === 'local') return local.items;
  const all = await craigslistArea(q, s, 4000);
  const keep = i => q.area !== 'us' || i.cur === 'USD';
  return Object.assign([...local.items, ...all.items].filter(keep),
    all.total > 1080 ? { note: `Showing the newest 1,080 of ${all.total} nationwide` } : {});
}

async function reverb(q) {
  const { min, max } = priceRange(q);
  const qs = plainQueries(q);
  const lists = await Promise.all(qs.map(async query => {
    const p = new URLSearchParams({ query, per_page: 50, sort: 'published_at|desc' });
    if (min != null) p.set('price_min', min);
    if (max != null) p.set('price_max', max);
    if (q.area === 'us') p.set('item_region', 'US');
    const cond = siteCondition(q);
    if (cond !== 'any') p.set('condition', cond === 'new' ? 'new' : 'used');
    const h = { headers: { 'Accept-Version': '3.0', Accept: 'application/hal+json', 'X-Display-Currency': 'USD' } };
    const first = await get('https://api.reverb.com/api/listings?' + p, h);
    const more = await Promise.all([2, 3, 4, 5, 6].filter(n => n <= first.total_pages && first.total > (n - 1) * 50)
      .map(n => get(`https://api.reverb.com/api/listings?${p}&page=${n}`, h).catch(() => ({ listings: [] }))));
    return [first, ...more].flatMap(r => r.listings);
  }));
  return Object.assign(lists.flat().map(l => make('reverb', l.id, {
    title: l.title, desc: `${l.make} ${l.model} ${strip(l.description)}`,
    url: l._links?.web?.href || `https://reverb.com/item/${l.id}`,
    img: l.photos?.[0]?._links?.small_crop?.href || l.photos?.[0]?._links?.thumbnail?.href,
    amount: Number(l.price.amount), cur: l.price.currency,
    cond: l.condition?.slug === 'brand-new' ? 'new' : l.condition ? 'used' : null, condText: l.condition?.display_name,
    place: l.shop_name, posted: Date.parse(l.published_at || l.created_at),
  })), qs.skipped ? { note: 'Too many OR combinations, searched the first 6' } : {});
}

async function goodwill(q) {
  if (siteCondition(q) === 'new') return [];
  const { min, max } = priceRange(q);
  const page = (searchText, n) =>
    get('https://buyerapi.shopgoodwill.com/api/Search/ItemListing', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        searchText, lowPrice: String(min ?? 0), highPrice: String(max ?? 999999), page: String(n), pageSize: '40',
        sortColumn: '1', sortDescending: 'false', categoryId: 0, categoryLevel: 1, categoryLevelNo: '1',
        selectedGroup: '', selectedCategoryIds: '', selectedSellerIds: '', catIds: '', partNumber: '', layout: '',
        searchBuyNowOnly: '', searchPickupOnly: 'false', searchNoPickupOnly: 'false', searchOneCentShippingOnly: 'false',
        searchDescriptions: 'false', searchClosedAuctions: 'false', closedAuctionEndingDate: '1/1/2026',
        closedAuctionDaysBack: '7', searchCanadaShipping: 'false', searchInternationalShippingOnly: 'false',
        searchUSOnlyShipping: 'false', savedSearchId: 0, useBuyerPrefs: 'true', isSize: false,
        isWeddingCatagory: 'false', isMultipleCategoryIds: false, isFromHeaderMenuTab: false,
      }),
    });
  const texts = [...new Set(plainQueries(q).map(t => t.replace(/\bsynths?\b/gi, 'synthesizer')))];
  const lists = (await Promise.all(texts.map(async t => {
    const first = await page(t, 1), more = Math.min(4, Math.ceil((first.searchResults?.itemCount || 0) / 40));
    return [first, ...await Promise.all(Array.from({ length: Math.max(0, more - 1) }, (_, i) => page(t, i + 2).catch(() => ({}))))];
  }))).flat();
  return lists.flatMap(d => d.searchResults?.items || []).map(i => make('goodwill', i.itemId, {
    title: i.title, desc: strip(i.description), url: `https://shopgoodwill.com/item/${i.itemId}`,
    img: (i.imageURL || '').replace(/\\/g, '/'), amount: i.currentPrice, cur: 'USD', cond: 'used', condText: 'Used',
    place: i.numBids ? `${i.numBids} bid${i.numBids > 1 ? 's' : ''}` : 'No bids yet',
    ends: i.remainingTime?.trim(), posted: Date.parse(i.startTime),
  }));
}

async function offerup(q) {
  const { min, max } = priceRange(q);
  const lists = await Promise.all(plainQueries(q, 3).map(async text => {
    const p = new URLSearchParams({ q: text });
    if (min != null) p.set('price_min', min);
    if (max != null) p.set('price_max', max);
    const html = await get('https://offerup.com/search?' + p, { credentials: 'include' }, 'text');
    const json = html.match(/__NEXT_DATA__"[^>]*>(.*?)<\/script>/s)?.[1];
    if (!json) throw new SourceError('Page layout changed or needs a sign-in', 'https://offerup.com/search?' + p);
    const tiles = JSON.parse(json).props?.pageProps?.searchFeedResponse?.looseTiles || [];
    return tiles.map(t => t.listing).filter(Boolean);
  }));
  return lists.flat().map(l => make('offerup', l.listingId, {
    title: l.title.replace(/(\w)-(?=\w)/g, l.title.includes(' ') ? '$1-' : '$1 '), url: `https://offerup.com/item/detail/${l.listingId}`,
    img: l.image?.url, amount: l.price ? Number(l.price) : null, cur: 'USD',
    cond: /new/i.test(l.conditionText || '') && !/like new/i.test(l.conditionText) ? 'new' : l.conditionText ? 'used' : null,
    condText: l.conditionText, place: l.locationName,
  }));
}

async function shop(sh, q) {
  const lists = await Promise.all(plainQueries(q, 3).map(async text => {
    if (sh.kind === 'woo') {
      const d = await get(`${sh.base}/wp-json/wc/store/v1/products?per_page=40&search=${encodeURIComponent(text)}`);
      return d.map(p => ({
        id: p.id, title: strip(p.name), desc: strip(p.short_description + ' ' + p.description), url: p.permalink,
        img: p.images?.[0]?.thumbnail, amount: Number(p.prices.price) / 10 ** p.prices.currency_minor_unit || null,
        cur: p.prices.currency_code, stock: p.is_in_stock, tags: (p.categories || []).map(c => c.name).join(' '),
      }));
    }
    const d = await get(`${sh.base}/search/suggest.json?q=${encodeURIComponent(text)}&resources%5Btype%5D=product&resources%5Blimit%5D=10&resources%5Boptions%5D%5Bunavailable_products%5D=last`);
    return (d.resources?.results?.products || []).map(p => ({
      id: p.id, title: strip(p.title), desc: strip(`${p.vendor} ${p.body}`), url: new URL(p.url.split('?')[0], sh.base).href,
      img: p.image, amount: Number(p.price) || null, cur: sh.currency, stock: p.available, tags: `${p.type} ${(p.tags || []).join(' ')}`,
    }));
  }));
  return lists.flat().filter(p => p.stock !== false).map(p => make('shop.' + sh.id, p.id, {
    title: p.title, desc: p.desc, url: p.url, img: p.img, amount: p.amount, cur: p.cur, place: sh.name,
    cond: guessCondition(`${p.title} ${p.tags}`) || 'new',
  }));
}

let token;
async function ebayApi(q, s) {
  if (!token || token.exp < Date.now()) {
    const t = await get('https://api.ebay.com/identity/v1/oauth2/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: 'Basic ' + btoa(`${s.ebayId}:${s.ebaySecret}`) },
      body: 'grant_type=client_credentials&scope=' + encodeURIComponent('https://api.ebay.com/oauth/api_scope'),
    });
    token = { v: t.access_token, exp: Date.now() + (t.expires_in - 120) * 1000 };
  }
  const { min, max } = priceRange(q);
  const filter = [];
  if (min != null || max != null) filter.push(`price:[${min ?? ''}..${max ?? ''}]`, 'priceCurrency:USD');
  const cond = siteCondition(q);
  if (cond === 'parts') filter.push('conditionIds:{7000}');
  else if (cond !== 'any') filter.push(`conditions:{${cond.toUpperCase()}}`);
  if (q.area === 'us') filter.push('itemLocationCountry:US');
  if (q.area === 'local') filter.push('deliveryOptions:{SELLER_ARRANGED_LOCAL_PICKUP}', 'pickupCountry:US', `pickupPostalCode:${s.zip}`, `pickupRadius:${q.miles || s.miles}`, 'pickupRadiusUnit:mi');
  const lists = await Promise.all(ebayQueries(q).map(text => {
    const p = new URLSearchParams({ q: text, limit: 200, sort: 'newlyListed' });
    if (filter.length) p.set('filter', filter.join(','));
    return get('https://api.ebay.com/buy/browse/v1/item_summary/search?' + p,
      { headers: { Authorization: 'Bearer ' + token.v, 'X-EBAY-C-MARKETPLACE-ID': 'EBAY_US' } });
  }));
  return lists.flatMap(d => d.itemSummaries || []).map(i => {
    const price = i.price || i.currentBidPrice || {};
    return make('ebay', i.legacyItemId || i.itemId, {
      title: i.title, url: `https://www.ebay.com/itm/${i.legacyItemId || i.itemId.split('|')[1]}`,
      img: i.thumbnailImages?.[0]?.imageUrl || i.image?.imageUrl,
      amount: price.value ? Number(price.value) : null, cur: price.currency || 'USD',
      cond: i.condition ? (/^new/i.test(i.condition) ? 'new' : 'used') : null, condText: i.condition,
      place: i.itemLocation?.country === 'US' ? i.seller?.username : i.itemLocation?.country,
      posted: Date.parse(i.itemCreationDate) || undefined,
    });
  });
}

export function ebayUrls(q, s) {
  const { min, max } = priceRange(q);
  return ebayQueries(q).map(text => {
    const p = new URLSearchParams({ _nkw: text, _sop: '10', _ipg: '240' });
    if (min != null) p.set('_udlo', min);
    if (max != null) p.set('_udhi', max);
    const id = { new: '1000', used: '3000', parts: '7000' }[siteCondition(q)];
    if (id) p.set('LH_ItemCondition', id);
    p.set('LH_PrefLoc', { us: '1', local: '99' }[q.area] || '2');
    if (q.area === 'local') { p.set('_stpos', s.zip); p.set('_sadis', q.miles || s.miles); p.set('_fspt', '1'); p.set('LH_LPickup', '1'); }
    return 'https://www.ebay.com/sch/i.html?' + p;
  });
}

// Pages are read in ordinary background tabs, tucked into one collapsed tab group.
// (A minimized window gives pages no size, and some stores then draw nothing.)
let group = null;
async function tuck(tabId) {
  try {
    if (group != null) { await chrome.tabs.group({ tabIds: tabId, groupId: group }); return; }
    group = await chrome.tabs.group({ tabIds: tabId });
    await chrome.tabGroups.update(group, { title: 'Gear Crawler', color: 'grey', collapsed: true });
  } catch { group = null; }
}
const wait = ms => new Promise(ok => setTimeout(ok, ms));

// Loads an address, waits for its listings to settle, then follows "next page".
// onPage gets each page's listings as soon as they are read.
export async function readPages(url, pages = 1, onPage = () => {}, stopped = () => false) {
  const tab = await chrome.tabs.create({ url, active: false });
  const target = { tabId: tab.id }, all = [], keys = new Set();
  await tuck(tab.id);
  const look = async n => {
    const run = o => chrome.scripting.executeScript({ target, ...o });
    await run({ files: ['reader.js'] }); // does nothing if this page already has it
    return (await run({ func: n => window.__gearCrawler?.snapshot(n), args: [n] }))[0]?.result;
  };
  try {
    for (let n = 1; n <= pages && !stopped(); n++) {
      const start = Date.now();
      let snap = null, count = -1, still = 0;
      while (Date.now() - start < 25000 && !stopped()) {
        await wait(700);
        snap = await look(n).catch(() => null) || snap; // null while the page is changing address
        if (!snap) continue;
        const fresh = snap.items.filter(i => !keys.has(i.src + i.id)).length;
        still = fresh === count ? still + 1 : 0; count = fresh;
        if (fresh && still >= 2 && (snap.ready === 'complete' || still >= 4)) break;
        if (snap.none && still >= 3) break;
        if (snap.blocked && Date.now() - start > 9000) break;
        if (!fresh && snap.items.length && still >= 6) break; // the same page again
      }
      if (!snap && !all.length) throw new SourceError('Page never finished loading', url);
      if (snap?.blocked && !all.length) throw new SourceError('Wants a person to check in. Open it once in a tab', url);
      if (snap && !snap.items.length && !snap.none && !all.length) throw new SourceError('Opened, but no listings could be read', snap.url);
      const fresh = (snap?.items || []).filter(i => !keys.has(i.src + i.id));
      fresh.forEach(i => keys.add(i.src + i.id));
      all.push(...fresh); onPage(fresh);
      if (!fresh.length || !snap.next || n === pages) break;
      await chrome.tabs.update(tab.id, { url: snap.next });
      await wait(600);
    }
    return all;
  } finally { chrome.tabs.remove(tab.id).catch(() => {}); }
}
export const DEPTH = { quick: 1, deep: 3, deepest: 8 };
const depth = (q, ctx) => (ctx.alert ? 1 : DEPTH[q.depth] || 3);

async function store(st, q, s, ctx) {
  const google = st.id === 'gshop' || st.id === 'gweb';
  const texts = google ? [nativeQuery(q, ' OR ') + minusSites(q)] : plainQueries(q, 3), out = [];
  let urls = Array.isArray(st.url) ? st.url : texts.map(t => fill(st.url, t));
  // Google Shopping shows one page per search, so ask for used gear separately as well.
  if (st.id === 'gshop' && siteCondition(q) !== 'new') urls = [...urls, fill(st.url, 'used ' + texts[0])];
  let failed, read = 0;
  for (const u of urls) {
    if (ctx.stopped?.()) break;
    try { out.push(...fromReader(await readPages(u, st.id === 'gshop' ? 1 : depth(q, ctx), list => ctx.progress?.(fromReader(list, s)), ctx.stopped), s)); read++; } catch (e) { failed = e; }
  }
  if (failed && !read) throw failed;
  return Object.assign(out, texts.skipped ? { note: 'Too many OR combinations, searched the first 3' } : {});
}
// Google can leave whole sites out by itself.
const minusSites = q => compile(q).places.filter(p => p.not).flatMap(p => p.vals).map(v => STORES.find(x => plainName(x.name) === plainName(v)) || v)
  .map(v => (typeof v === 'string' ? (/^[\w-]+(\.[\w-]+)+$/.test(v) ? v : null) : hostOf([].concat(v.url)[0]).replace(/^www\./, '')))
  .filter(Boolean).map(h => ` -site:${h}`).join('');

async function ebay(q, s, ctx) {
  if (s.ebayId && s.ebaySecret) return ebayApi(q, s);
  if (ctx.alert && !s.tabAlerts) return Object.assign([], { skipped: true });
  const out = [];
  for (const url of ebayUrls(q, s)) out.push(...fromReader(await readPages(url, depth(q, ctx), list => ctx.progress?.(nearby(q, fromReader(list, s))), ctx.stopped), s));
  // Below its real matches eBay pads the page with sellers from anywhere.
  return nearby(q, out);
}
const nearby = (q, list) => (q.area === 'local' ? list.filter(i => /\bmi from\b/.test(i.place || ''))
  : q.area === 'us' ? list.filter(i => !i.place || /United States/.test(i.place)) : list);

async function web(q, s) {
  const p = new URLSearchParams({ q: `${nativeQuery(q, ' OR ')} for sale`.slice(0, 390), count: 20, country: 'us' });
  if (globalThis.chrome && !s.braveKey) return [];
  const d = await get('https://api.search.brave.com/res/v1/web/search?' + p, { headers: { 'X-Subscription-Token': s.braveKey } });
  return (d.web?.results || []).map(r => make('web', r.url, {
    title: strip(r.title), desc: strip(r.description), url: r.url, img: r.thumbnail?.src, web: true,
    place: new URL(r.url).hostname.replace(/^www\./, ''), cond: null,
  }));
}

/* ---------- running a search ---------- */

const inArea = (x, area) => area !== 'local' && (area !== 'us' || (x.area || (x.currency && x.currency !== 'USD' ? 'world' : 'us')) === 'us');
export const activeShops = s => [...SHOPS, ...s.customShops].filter(x => !s.shopsOff.includes(x.id));

// One job per place searched, for the area the search asks for. Local means places
// with something near you: Craigslist, OfferUp and eBay local pickup.
export function jobs(s, q = {}) {
  const area = q.area || 'world', list = [], add = (id, run, tab) => s.sources[id] && list.push({ id, group: id, name: SOURCE_NAMES[id], run, tab });
  add('craigslist', craigslist);
  add('ebay', ebay, !(s.ebayId && s.ebaySecret));
  add('offerup', offerup);
  if (area === 'local') return wanted(list, q);
  add('reverb', reverb);
  add('goodwill', goodwill);
  if (s.braveKey) add('web', web);
  if (s.sources.stores) for (const st of allStores(s)) {
    if (!s.storesOff.includes(st.id) && inArea(st, area)) list.push({ id: st.id, group: st.id, name: st.name, host: hostOf([].concat(st.url)[0]), tab: true, run: (q, s, ctx) => store(st, q, s, ctx) });
  }
  if (s.sources.shops) for (const sh of activeShops(s)) {
    if (inArea(sh, area)) list.push({ id: 'shop.' + sh.id, group: 'shops', name: sh.name, host: hostOf(sh.base), run: q => shop(sh, q) });
  }
  return wanted(list, q);
}
// Drops places a "Store is not" field rules out, before they are even opened.
function wanted(list, q) {
  if (!q.rows) return list;
  const { places } = compile(q);
  return list.filter(j => places.every(p => {
    if (p.page || j.id === 'gshop' || j.id === 'gweb') return p.not || j.id.startsWith('g') || p.page;
    const hit = p.vals.some(v => samePlace(v, [j.name, j.id, j.host || hostOf(HOSTS[j.id] || '')]));
    return p.not ? !hit : hit;
  }));
}
const HOSTS = { craigslist: 'https://craigslist.org', reverb: 'https://reverb.com', ebay: 'https://ebay.com', goodwill: 'https://shopgoodwill.com', offerup: 'https://offerup.com' };
function hostOf(u) { try { return new URL(u).hostname; } catch { return ''; } }

export function finish(raw, q, r) {
  const c = compile(q), seen = new Set(), out = [];
  for (const i of raw) {
    const dupe = i.dupe ? `${i.src}|${i.dupe}` : i.key;
    if (seen.has(i.key) || seen.has(dupe)) continue;
    const item = { ...i, usd: toUSD(i.amount, i.cur, r), names: [SOURCE_NAMES[i.src], i.src, i.name, i.store, i.src.startsWith('shop.') ? i.place : null, hostOf(i.src === 'gshop' ? '' : i.url)] };
    const level = match(item, q, c);
    if (!level) continue;
    seen.add(i.key).add(dupe);
    const { desc, dupe: _d, siteMatched, names, ...rest } = item;
    out.push({ ...rest, level, price: show(item.amount, item.cur) });
  }
  return out;
}

export async function runJob(job, q, s, ctx = {}) {
  const raw = await job.run(q, s, ctx);
  return { items: finish(raw, q, await rates()), checked: raw.length, note: raw.note, skipped: raw.skipped };
}

// Items read off a page the person has open (Facebook, eBay, Gear Exchange).
export const fromReader = (list, s) => list.map(i => {
  const st = allStores(s).find(x => x.id === i.src), p = parsePrice(i.priceText) || {};
  const cur = st?.cur && ['USD', 'SEK'].includes(p.cur) ? st.cur : p.cur || 'USD';
  const guess = guessCondition(i.title);
  return make(i.src, i.id, {
    title: i.title, desc: i.desc, url: i.src === 'gshop' ? shoppingLink(i) : i.url, img: i.img,
    web: i.src === 'gweb' || undefined,
    amount: p.amount ?? (/\bfree\b/i.test(i.priceText || '') ? 0 : null), cur,
    cond: guess || i.cond || (st?.kind === 'store' ? 'new' : st?.kind === 'used' ? 'used' : null), condText: i.condText,
    place: i.store || i.place, store: i.store, name: st?.custom ? st.name : undefined,
  });
});
const plainName = n => (n || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const storeNamed = n => STORES.find(x => x.id !== 'gshop' && plainName(x.name) === plainName(n));
// Google does not expose the store's own link, so go to that store's search for the item.
function shoppingLink(i) {
  const st = storeNamed(i.store);
  if (st) return storeUrl(st, i.title);
  if (/^ebay/i.test(i.store)) return 'https://www.ebay.com/sch/i.html?_nkw=' + encodeURIComponent(i.title);
  if (/^reverb/i.test(i.store)) return 'https://reverb.com/marketplace?query=' + encodeURIComponent(i.title);
  return 'https://www.google.com/search?q=' + encodeURIComponent(`${i.title} ${i.store}`);
}
// Drop a Google Shopping row when the same store's own listing is already here at the same price.
export function withoutRepeats(items) {
  const bare = u => (u || '').replace(/^https?:\/\/(www\.)?/, '').split(/[?#]/)[0].replace(/\/$/, '').toLowerCase();
  const direct = new Set(items.filter(i => i.src !== 'gweb').map(i => bare(i.url)));
  items = items.filter(i => i.src !== 'gweb' || !direct.has(bare(i.url)));
  const own = new Set(items.filter(i => i.src !== 'gshop' && i.amount).map(i => `${plainName(i.src.startsWith('shop.') ? i.place : SOURCE_NAMES[i.src])}|${Math.round(i.amount)}`));
  return items.filter(i => i.src !== 'gshop' || !own.has(`${plainName(i.store)}|${Math.round(i.amount)}`));
}

/* ---------- pop-open buttons ---------- */

export function openLinks(q, s) {
  const { min, max } = priceRange(q), e = encodeURIComponent;
  const plain = plainQueries(q, 3), g = nativeQuery(q, ' OR ');
  const each = f => plain.map(f);
  const fb = text => {
    const p = new URLSearchParams({ query: text, sortBy: 'creation_time_descend' });
    if (min != null) p.set('minPrice', min);
    if (max != null) p.set('maxPrice', max);
    const cond = siteCondition(q);
    if (cond === 'new') p.set('itemCondition', 'new');
    if (cond === 'used') p.set('itemCondition', 'used_like_new,used_good,used_fair');
    return `https://www.facebook.com/marketplace/${s.fbCity ? e(s.fbCity) + '/' : ''}search?${p}`;
  };
  const site = d => `https://www.google.com/search?q=${e(`site:${d} ${g}`)}`;
  return [
    { group: 'Facebook', links: [
      { name: 'Marketplace', urls: each(fb) },
      { name: 'Public group posts', urls: each(t => `https://www.facebook.com/search/posts/?q=${e(t)}`) },
      { name: 'Find gear groups', urls: [`https://www.facebook.com/search/groups/?q=${e('synth buy sell trade')}`] },
      ...s.fbGroups.map(x => ({ name: x.name, urls: each(t => `https://www.facebook.com/groups/${e(x.id)}/search/?q=${e(t)}`) })),
    ] },
    { group: 'Discord', copy: plain[0] || '', links: s.discords.map(x => ({ name: x.name, urls: [x.url] })) },
    { group: 'Google', links: [
      { name: 'Shopping', urls: [`https://www.google.com/search?udm=28&q=${e(g)}`] },
      { name: 'Whole web', urls: [`https://www.google.com/search?q=${e(g + ' for sale')}`] },
    ] },
    { group: 'Marketplaces', links: [
      { name: 'eBay', urls: ebayUrls(q, s) },
      ...allStores(s).filter(x => inArea(x, q.area) && (x.kind === 'market' || x.id === 'vinted.com')).map(x => ({ name: x.name, urls: each(t => storeUrl(x, t)) })),
      { name: 'EstateSales.net', urls: [site('estatesales.net')] },
    ] },
    { group: 'Stores', links: [
      ...allStores(s).filter(x => inArea(x, q.area) && x.kind !== 'market' && !['vinted.com', 'gshop', 'gweb', 'long-mcquade.com'].includes(x.id)).map(x => ({ name: x.name, urls: each(t => storeUrl(x, t)) })),
      ...(q.area === 'local' ? [] : [{ name: 'ModularGrid', urls: [site('modulargrid.net')] }, ...(q.area === 'us' ? [] : [{ name: 'Long & McQuade', urls: [site('long-mcquade.com')] }])]),
      ...s.extraLinks.map(x => ({ name: x.name, urls: [x.url.replace(/\{q\}/g, e(plain[0] || ''))] })),
    ] },
  ];
}

export async function detectShop(base) {
  const has = async (u, test) => { try { return test(await get(base + u)); } catch { return false; } };
  if (await has('/search/suggest.json?q=synth&resources%5Btype%5D=product&resources%5Blimit%5D=1', d => !!d.resources)) return 'shopify';
  if (await has('/wp-json/wc/store/v1/products?per_page=1', d => Array.isArray(d))) return 'woo';
  return null;
}
