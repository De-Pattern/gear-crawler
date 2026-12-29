// Reads listings already on the page you are looking at. It never scrolls,
// clicks or loads anything by itself.
(() => {
  if (window.__gearCrawler) return;
  const SITES = [
    { host: 'www.facebook.com', src: 'facebook', re: /\/marketplace\/item\/(\d+)/, url: id => `https://www.facebook.com/marketplace/item/${id}/` },
    { host: 'www.facebook.com', src: 'facebook', re: /\/groups\/([^/]+\/(?:posts|permalink)\/\d+)/, post: true, url: id => `https://www.facebook.com/groups/${id}/` },
    { host: 'www.ebay.com', src: 'ebay', re: /\/itm\/(?:[^/?]+\/)?(\d{9,})/, url: id => `https://www.ebay.com/itm/${id}` },
    { host: 'www.sweetwater.com', src: 'gearexchange', re: /\/used\/listings\/(\d+)/, url: (id, a) => a.href.split('?')[0] },
  ].filter(s => s.host === location.hostname && (s.src !== 'gearexchange' || location.pathname.startsWith('/used')));
  // $1,200.00 / £ 420 / €1.200,00 / 450 € / ¥58,000 / 58,000円 / 5 000 kr / 1 200 zł / CHF 300
  const PRICE = /(?:US|CA|C|AU|A|NZ)?\s?[$£€¥￥]\s?\d[\d.,]*|CHF\s?\d[\d'’.,]*|\d[\d.,]*(?:[ \u00a0\u202f]\d{3})*(?:,\d{2})?\s?(?:€|円|kr\b|zł|:-)/;
  const JUNK = /^(opens in a new|brand new$|pre-?owned|sponsored|shop on ebay|see more|like|comment|share|just listed|free shipping)/i;

  function card(a, site, id) {
    let el = a;
    for (let i = 0; i < 12 && el.parentElement && el.parentElement !== document.body; i++) {
      const p = el.parentElement;
      const others = [...p.querySelectorAll('a[href]')].some(x => { const m = x.href.match(site.re); return m && m[1] !== id; });
      if (others) break;
      el = p;
      if (site.post && p.getAttribute('role') === 'article') break;
    }
    return el;
  }

  function realUrl(href) {
    try {
      const u = new URL(href), inner = u.searchParams.get('url');
      if (/sspa|\/click|redirect/i.test(u.pathname) && inner) return new URL(inner, u.origin).href;
    } catch {}
    return href;
  }
  // The part of an address that names the product, without tracking extras.
  function idOf(href) {
    const u = new URL(href), asin = u.pathname.match(/\/dp\/(\w{10})/)?.[1];
    if (asin) return asin;
    const keep = [...u.searchParams].filter(([k, v]) => /^(id|pid|product|productid|item|itemid|sku|products_id|p_id|prd)$/i.test(k) && v).map(([k, v]) => `${k}=${v}`).join('&');
    return u.pathname + (keep ? '?' + keep : '');
  }
  const clean = t => (t || '').replace(/opens in a new window or tab/i, '').replace(/^\s*new listing\s*/i, '').replace(/\s+/g, ' ').trim();
  const condOf = t => (/pre-?owned|\bused\b|refurbished|open[- ]box|parts only|(mint|excellent|great|good|fair|poor) condition/i.test(t) ? 'used' : /brand new|\bnew condition\b/i.test(t) ? 'new' : null);

  // Any store: start from each price on the page and climb to the card that holds
  // one product link and one picture. Needs no knowledge of the store's own layout.
  const NOT_PRICE = /shipping|delivery|\/\s?mo|month|save|was\b|msrp|reg\.|list price|compare|off\b|coupon|as low|starting|payments|orders? over|gift|under \$|& up|versand/i;
  function readAny() {
    const out = new Map(), here = location.href.split('#')[0];
    for (const el of document.querySelectorAll('span,div,p,strong,b,ins,data,a,li,sale-price')) {
      if (el.childElementCount > 6) continue;
      const t = clean(el.innerText);
      if (!t || t.length > 34 || !PRICE.test(t) || NOT_PRICE.test(t) || t[0] === '+' || el.closest('s,del,header,footer,nav')) continue;
      let c = el, link;
      for (let i = 0; i < 9 && c && c !== document.body; i++, c = c.parentElement) {
        if ((c.innerText || '').length > 1500) { c = null; break; }
        const img = c.querySelector('img');
        const as = [...(c.matches('a[href]') ? [c] : []), ...c.querySelectorAll('a[href]')]
          .filter(x => /^https?:/.test(x.href) && x.href.split('#')[0] !== here && !/^(javascript|mailto)/.test(x.href) && !/review|\/cart|login|compare|wish/i.test(x.href));
        if (!img || !as.length) continue;
        // The product is what the card links to most (picture, name, price).
        const times = {}; as.forEach(x => { const k = idOf(realUrl(x.href)); (times[k] ||= { x, k, n: 0 }).n++; });
        const best = Object.values(times).sort((m, n) => n.n - m.n)[0], name = nameIn(c, best.x);
        if (name) link = { x: best.x, t: name };
        if (link) break;
      }
      if (!c || !link) continue;
      const real = realUrl(link.x.href), id = idOf(real), at = new URL(real);
      const url = at.origin + (/^\w{10}$/.test(id) && /amazon/.test(at.host) ? '/dp/' + id : id);
      if (out.has(id) || id.length < 4) continue;
      const text = c.innerText.trim(), img = [...c.querySelectorAll('img')].map(i => i.currentSrc || i.src || i.dataset.src || '').find(u => /^https:/.test(u));
      out.set(id, { src: location.hostname.replace(/^www\./, ''), generic: true, id, title: link.t.slice(0, 180), desc: text.slice(0, 1500), url,
        img: img || null, priceText: t.match(PRICE)[0], cond: condOf(link.t + '\n' + text) });
    }
    return [...out.values()];
  }
  // The best name in a card: words that also appear in its address, then headings, then length.
  const NOT_NAME = /^(product (img|image)|visi?t? |view\b|large |quick|add to|buy|more info|details|\d+ (foto|photo|image|bild)|sale\b|new$|used$|sold out|in stock|image \d|gå til|zur anzeige|sponsored|ad$|save )/i;
  function nameIn(card, a) {
    let slug = '';
    try { slug = decodeURIComponent(new URL(a.href).pathname).toLowerCase(); } catch {}
    const all = [];
    const say = (t, bonus) => {
      t = clean(t);
      if (t.length < 4 || t.length > 220 || NOT_NAME.test(t) || JUNK.test(t) || t.replace(PRICE, '').replace(/[^\p{L}\p{N}]/gu, '').length < 4 || NOT_PRICE.test(t.slice(0, 12))) return;
      const words = [...new Set(t.toLowerCase().split(/[^\p{L}\p{N}]+/u))].filter(w => w.length > 1);
      const hit = words.filter(w => slug.includes(w)).length;
      all.push({ t, s: Math.min(hit, 6) * 2 + (t.length > 100 ? 0 : Math.min(t.length, 70) / 35) + bonus - (/(\.\.\.|…)$/.test(t) ? 1.5 : 0) });
    };
    card.querySelectorAll('h1,h2,h3,h4,h5,h6,[role=heading]').forEach(x => say(x.innerText, 2));
    for (const x of [a, ...card.querySelectorAll('a[href]')]) { (x.innerText || '').split('\n').slice(0, 6).forEach(l => say(l, 1)); say(x.title, 0); say(x.ariaLabel?.replace(/^(go to|shop|open|link to) /i, ''), -1); }
    card.querySelectorAll('img[alt]').forEach(x => say(x.alt, 0));
    return all.sort((m, n) => n.s - m.s)[0]?.t;
  }

  // Google Shopping gives a labelled price per product and names the store, but no link.
  function readShopping() {
    const out = new Map();
    for (const el of document.querySelectorAll('[aria-label^="Current Price"]')) {
      const c = el.closest('li, [data-pid]'), title = clean(c?.querySelector('[role=img][title]')?.title || c?.querySelector('img[alt]')?.alt).replace(/\.$/, '');
      if (!title) continue;
      const lines = c.innerText.split('\n').map(clean).filter(Boolean);
      const store = lines.find(l => l !== title && !PRICE.test(l) && !/^(pre-?owned|refurbished|used|new|sale|also nearby|nearby|popular|trending|best |top |in store|\d+% off|low price|\(|& more|free|get it|\d)/i.test(l));
      const label = el.ariaLabel, id = `${title}|${store}`.toLowerCase();
      if (!store || out.has(id)) continue;
      out.set(id, { src: 'gshop', id, title, desc: '', store, url: '', img: null, priceText: label.match(PRICE)?.[0] || '', cond: /pre-?owned|used|refurb/i.test(label + title) ? 'used' : 'new' });
    }
    return [...out.values()];
  }

  // Ordinary Google results: heading, address and, when shown, a price.
  function readWeb() {
    const out = new Map();
    for (const h of document.querySelectorAll('a[href] h3')) {
      const a = h.closest('a');
      if (!/^https?:/.test(a.href) || /(^|\.)(google|youtube|wikipedia|instagram|tiktok|pinterest)\./.test(a.hostname)) continue;
      const url = a.href.split('#')[0], box = h.closest('[data-rpos], .MjjYud, .g') || a.parentElement.parentElement;
      if (out.has(url)) continue;
      const text = (box.innerText || '').slice(0, 900);
      out.set(url, { src: 'gweb', id: url, title: clean(h.innerText).slice(0, 180), desc: text, url, store: a.hostname.replace(/^www\./, ''), img: null, priceText: text.match(PRICE)?.[0] || '', cond: condOf(text) });
    }
    return [...out.values()];
  }

  function read() {
    if (location.hostname === 'www.google.com') return /[?&]udm=28\b/.test(location.search) ? readShopping() : readWeb();
    if (!SITES.length) return readAny();
    const found = new Map();
    for (const site of SITES) for (const a of document.querySelectorAll('a[href]')) {
      const id = a.href.match(site.re)?.[1];
      if (!id || found.has(id)) continue;
      const el = card(a, site, id);
      const text = (el.innerText || el.textContent || '').trim();
      const lines = text.split('\n').map(s => s.replace(/opens in a new window or tab/i, '').replace(/^\s*new listing\s*/i, '').trim()).filter(s => s && !JUNK.test(s));
      const img = [...el.querySelectorAll('img')].find(i => /^https:/.test(i.currentSrc || i.src) && (i.width > 60 || i.naturalWidth > 60 || !i.complete)) || el.querySelector('img');
      const words = lines.filter(l => !PRICE.test(l) || l.replace(PRICE, '').trim().length > 12);
      const heading = clean(el.querySelector('[role=heading], h2, h3')?.innerText);
      let title;
      if (site.post) title = words.sort((x, y) => y.length - x.length)[0];
      else title = [heading, words.find(l => l.length > 8 && !JUNK.test(l)), clean(img?.alt)].find(t => t && !JUNK.test(t) && !PRICE.test(t.slice(0, 8)));
      title = title?.split('\n')[0].trim();
      if (!title || /^shop on ebay$/i.test(title)) continue;
      const at = lines.indexOf(title);
      found.set(id, {
        src: site.src, id, title: title.slice(0, 180), desc: text.slice(0, 1500), url: site.url(id, a),
        img: /^https:/.test(img?.currentSrc || img?.src || '') ? img.currentSrc || img.src : null,
        priceText: text.match(PRICE)?.[0] || (/^free$/im.test(text) ? 'free' : ''),
        cond: /pre-?owned|\bused\b|refurbished|open box|parts only/i.test(text) ? 'used' : /brand new|^new$/im.test(text) ? 'new' : site.src === 'gearexchange' ? 'used' : null,
        condText: site.src === 'ebay' ? lines.find(l => l.length < 40 && l !== title && /^(parts only|for parts|pre-?owned|brand new|open box|new \(other\)|(?:\w+ ?- ?)?refurbished|used)/i.test(l)) : undefined,
        place: site.src === 'facebook' ? (site.post ? 'Group post' : lines.slice(at + 1).find(l => /,\s?[A-Z]{2}$/.test(l)) || 'Marketplace')
          : site.src === 'ebay' ? lines.find(l => /\bmi from\b/.test(l)) || lines.find(l => /^located in /i.test(l))?.replace(/^located in /i, '') : undefined,
      });
    }
    return [...found.values()];
  }

  // The link to page n + 1, wherever this store puts it.
  function next(n) {
    const want = String(n + 1), here = location.href.split('#')[0];
    const paged = new RegExp(`(?:page|pag|pg|seite|sida|side|[?&/](?:p|o|start))\\W{0,3}\\d`, 'i');
    let best = null, top = 0;
    for (const a of document.querySelectorAll('a[href], link[rel=next]')) {
      if (!/^https?:/.test(a.href) || a.hostname && a.hostname !== location.hostname || a.href.split('#')[0] === here || a.getAttribute('aria-disabled') === 'true') continue;
      const t = (a.innerText || '').trim(), label = [a.ariaLabel, a.title, a.rel, a.className, a.parentElement?.className].join(' ');
      const isPager = paged.test(a.href) || !!a.closest('[class*=pagin i],[class*=pager i],[aria-label*=pagin i],nav[role=navigation]');
      let score = 0;
      if (a.rel === 'next') score = 5;
      else if (isPager && /\bnext\b|nächste|volgende|neste|nästa|suivant|次/i.test(t + ' ' + label)) score = 4;
      else if (isPager && t === want) score = 3;
      if (score > top) { top = score; best = a.href; }
    }
    if (!best) return null;
    // Some stores drop the search words from the link; put them back.
    const u = new URL(best);
    if (u.pathname === location.pathname) new URLSearchParams(location.search).forEach((v, k) => { if (!u.searchParams.has(k) && /^(q|k|query|search|keyword|s|sw|ntt|searchterm)/i.test(k)) u.searchParams.set(k, v); });
    return u.href;
  }
  const CHECK = /captcha|robot|verify|verification|security measure|pardon our interruption|attention required|just a moment|client challenge|error page|denied|forbidden|unusual traffic/i;
  const NONE = /\b(no|0|zero) (exact )?(results|products|items|matches|listings|ads)\b|did not match|(couldn.t|could not|can.t) find|nothing (was |were )?found|your search .{0,60}returned no/i;
  function snapshot(page) {
    const items = read(), text = (document.body?.innerText || '').slice(0, 6000);
    return { items, next: next(page), ready: document.readyState, url: location.href,
      blocked: !items.length && (CHECK.test(document.title) || /^\/sorry\//.test(location.pathname) || (text.length < 1500 && CHECK.test(text))), none: !items.length && NONE.test(text) };
  }
  window.__gearCrawler = { snapshot };

  // On pages the person opens themselves, pass along what is on screen.
  const sent = new Set();
  let timer, last = 0;
  function report() {
    last = Date.now();
    const fresh = read().filter(i => !sent.has(i.src + i.id));
    if (!fresh.length) return;
    fresh.forEach(i => sent.add(i.src + i.id));
    try { chrome.runtime.sendMessage({ type: 'reader:items', items: fresh }).catch(() => {}); }
    catch { observer.disconnect(); } // the extension was updated; this copy is retired
  }
  // Some pages never stop changing, so report at least every 4 seconds.
  const observer = new MutationObserver(() => { clearTimeout(timer); if (Date.now() - last > 4000) report(); else timer = setTimeout(report, 1200); });
  if (document.body) observer.observe(document.body, { childList: true, subtree: true });
  report();
})();
