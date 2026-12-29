import { nativeQuery, plainQueries, ebayQueries, priceRange, match, compile, guessCondition, siteCondition } from './query.js';

export const DEFAULTS = {
  zip: '15222', miles: 100, fbCity: 'pittsburgh',
  sources: { craigslist: true, reverb: true, ebay: true, goodwill: true, offerup: true, shops: true, web: true },
  craigslistArea: 'all',
  shopsOff: [], customShops: [],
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

export const SOURCE_NAMES = {
  craigslist: 'Craigslist', reverb: 'Reverb', ebay: 'eBay', goodwill: 'Goodwill',
  offerup: 'OfferUp', shops: 'Synth shops', web: 'Web',
  facebook: 'Facebook', gearexchange: 'Gear Exchange',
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
const FALLBACK = { USD: 1, GBP: 0.75, EUR: 0.86, CAD: 1.38, AUD: 1.5, JPY: 150 };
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

export function parsePrice(text) {
  const m = (text || '').match(/(US|CA|C|AU|A)?\s?([$£€])\s?(\d[\d,]*(?:\.\d{1,2})?)/);
  if (!m) return null;
  const cur = m[2] === '£' ? 'GBP' : m[2] === '€' ? 'EUR' : /^C/.test(m[1] || '') ? 'CAD' : /^A/.test(m[1] || '') ? 'AUD' : 'USD';
  return { amount: Number(m[3].replace(/,/g, '')), cur };
}

/* ---------- connectors: each returns raw items ---------- */

async function craigslistArea(q, s, miles) {
  const { min, max } = priceRange(q);
  const p = new URLSearchParams({
    searchPath: 'sss', query: nativeQuery(q, '|'), postal: s.zip, search_distance: miles,
    sort: 'date', batch: '1-0-360-1-0', lang: 'en', cc: 'us',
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
  const local = await craigslistArea(q, s, s.miles);
  local.items.forEach(i => (i.local = true));
  if (s.craigslistArea !== 'all') return local.items;
  const all = await craigslistArea(q, s, 4000);
  return Object.assign([...local.items, ...all.items],
    all.total > 360 ? { note: `Showing the newest 360 of ${all.total} nationwide` } : {});
}

async function reverb(q) {
  const { min, max } = priceRange(q);
  const qs = plainQueries(q);
  const lists = await Promise.all(qs.map(async query => {
    const p = new URLSearchParams({ query, per_page: 50, sort: 'published_at|desc' });
    if (min != null) p.set('price_min', min);
    if (max != null) p.set('price_max', max);
    const cond = siteCondition(q);
    if (cond !== 'any') p.set('condition', cond === 'new' ? 'new' : 'used');
    const h = { headers: { 'Accept-Version': '3.0', Accept: 'application/hal+json', 'X-Display-Currency': 'USD' } };
    const first = await get('https://api.reverb.com/api/listings?' + p, h);
    const more = await Promise.all([2, 3].filter(n => n <= first.total_pages && first.total > (n - 1) * 50)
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
  const lists = await Promise.all([...new Set(plainQueries(q).map(t => t.replace(/\bsynths?\b/gi, 'synthesizer')))].map(searchText =>
    get('https://buyerapi.shopgoodwill.com/api/Search/ItemListing', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        searchText, lowPrice: String(min ?? 0), highPrice: String(max ?? 999999), page: '1', pageSize: '40',
        sortColumn: '1', sortDescending: 'false', categoryId: 0, categoryLevel: 1, categoryLevelNo: '1',
        selectedGroup: '', selectedCategoryIds: '', selectedSellerIds: '', catIds: '', partNumber: '', layout: '',
        searchBuyNowOnly: '', searchPickupOnly: 'false', searchNoPickupOnly: 'false', searchOneCentShippingOnly: 'false',
        searchDescriptions: 'false', searchClosedAuctions: 'false', closedAuctionEndingDate: '1/1/2026',
        closedAuctionDaysBack: '7', searchCanadaShipping: 'false', searchInternationalShippingOnly: 'false',
        searchUSOnlyShipping: 'false', savedSearchId: 0, useBuyerPrefs: 'true', isSize: false,
        isWeddingCatagory: 'false', isMultipleCategoryIds: false, isFromHeaderMenuTab: false,
      }),
    })));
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

export function ebayUrls(q) {
  const { min, max } = priceRange(q);
  return ebayQueries(q).map(text => {
    const p = new URLSearchParams({ _nkw: text, _sop: '10', _ipg: '120' });
    if (min != null) p.set('_udlo', min);
    if (max != null) p.set('_udhi', max);
    const id = { new: '1000', used: '3000', parts: '7000' }[siteCondition(q)];
    if (id) p.set('LH_ItemCondition', id);
    return 'https://www.ebay.com/sch/i.html?' + p;
  });
}

// Opens a page in a quiet background tab, waits for reader.js to report, closes it.
export async function readInTab(url) {
  const tab = await chrome.tabs.create({ url, active: false });
  try {
    return await new Promise((ok, fail) => {
      const done = (fn, v) => { clearTimeout(t); chrome.runtime.onMessage.removeListener(on); fn(v); };
      const on = (msg, sender) => {
        if (msg.type !== 'reader:items' || sender.tab?.id !== tab.id) return;
        if (msg.blocked) done(fail, new SourceError('Wants a person to check in. Open it once in a tab', url));
        else if (msg.items.length || msg.final) done(ok, msg.items);
      };
      const t = setTimeout(() => done(fail, new SourceError('Page never finished loading', url)), 20000);
      chrome.runtime.onMessage.addListener(on);
    });
  } finally { chrome.tabs.remove(tab.id).catch(() => {}); }
}

async function ebay(q, s, ctx) {
  if (s.ebayId && s.ebaySecret) return ebayApi(q, s);
  if (ctx.alert && !s.tabAlerts) return Object.assign([], { skipped: true });
  const out = [];
  for (const url of ebayUrls(q)) out.push(...fromReader(await readInTab(url)));
  return out;
}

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

export const activeShops = s => [...SHOPS, ...s.customShops].filter(x => !s.shopsOff.includes(x.id));

// One job per place searched. Shops count separately so one slow shop holds nothing up.
export function jobs(s, only) {
  const on = id => s.sources[id] && (!only || only.includes(id));
  const list = [];
  const add = (id, run) => list.push({ id, group: id, name: SOURCE_NAMES[id], run });
  if (on('craigslist')) add('craigslist', craigslist);
  if (on('reverb')) add('reverb', reverb);
  if (on('ebay')) add('ebay', ebay);
  if (on('goodwill')) add('goodwill', goodwill);
  if (on('offerup')) add('offerup', offerup);
  if (on('web') && s.braveKey) add('web', web);
  if (on('shops')) for (const sh of activeShops(s)) list.push({ id: 'shop.' + sh.id, group: 'shops', name: sh.name, run: q => shop(sh, q) });
  return list;
}

export function finish(raw, q, r) {
  const c = compile(q), seen = new Set(), out = [];
  for (const i of raw) {
    const dupe = i.dupe ? `${i.src}|${i.dupe}` : i.key;
    if (seen.has(i.key) || seen.has(dupe)) continue;
    const item = { ...i, usd: toUSD(i.amount, i.cur, r) };
    const level = match(item, q, c);
    if (!level) continue;
    seen.add(i.key).add(dupe);
    const { desc, dupe: _d, siteMatched, ...rest } = item;
    out.push({ ...rest, level, price: show(item.amount, item.cur) });
  }
  return out;
}

export async function runJob(job, q, s, ctx = {}) {
  const raw = await job.run(q, s, ctx);
  return { items: finish(raw, q, await rates()), checked: raw.length, note: raw.note, skipped: raw.skipped };
}

// Items read off a page the person has open (Facebook, eBay, Gear Exchange).
export const fromReader = (list) => list.map(i => {
  const p = parsePrice(i.priceText) || {};
  return make(i.src, i.id, {
    title: i.title, desc: i.desc, url: i.url, img: i.img, amount: p.amount ?? (/\bfree\b/i.test(i.priceText || '') ? 0 : null), cur: p.cur || 'USD',
    cond: i.cond, condText: i.condText, place: i.place,
  });
});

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
      { name: 'Mercari', urls: each(t => `https://www.mercari.com/search/?keyword=${e(t)}`) },
      { name: 'Vinted', urls: each(t => `https://www.vinted.com/catalog?search_text=${e(t)}`) },
      { name: 'Kijiji (Canada)', urls: each(t => `https://www.kijiji.ca/b-canada/${e(t.replace(/\s+/g, '-'))}/k0l0`) },
      { name: 'Kleinanzeigen (Germany)', urls: each(t => `https://www.kleinanzeigen.de/s-${e(t.toLowerCase().replace(/\s+/g, '-'))}/k0`) },
      { name: 'Auctions (HiBid)', urls: each(t => `https://hibid.com/lots?q=${e(t)}`) },
      { name: 'EstateSales.net', urls: [site('estatesales.net')] },
    ] },
    { group: 'More', links: [
      { name: 'Gear Exchange', urls: [site('sweetwater.com/used/listings')] },
      { name: 'eBay', urls: ebayUrls(q) },
      { name: 'Perfect Circuit', urls: [site('perfectcircuit.com')] },
      { name: 'Guitar Center Used', urls: [site('guitarcenter.com/Used')] },
      { name: 'ModularGrid', urls: [site('modulargrid.net')] },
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
