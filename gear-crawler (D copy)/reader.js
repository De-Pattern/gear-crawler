// Reads listings already on the page you are looking at. It never scrolls,
// clicks or loads anything by itself.
(() => {
  const SITES = [
    { host: 'www.facebook.com', src: 'facebook', re: /\/marketplace\/item\/(\d+)/, url: id => `https://www.facebook.com/marketplace/item/${id}/` },
    { host: 'www.facebook.com', src: 'facebook', re: /\/groups\/([^/]+\/(?:posts|permalink)\/\d+)/, post: true, url: id => `https://www.facebook.com/groups/${id}/` },
    { host: 'www.ebay.com', src: 'ebay', re: /\/itm\/(?:[^/?]+\/)?(\d{9,})/, url: id => `https://www.ebay.com/itm/${id}` },
    { host: 'www.sweetwater.com', src: 'gearexchange', re: /\/used\/listings\/(\d+)/, url: (id, a) => a.href.split('?')[0] },
  ].filter(s => s.host === location.hostname);
  const PRICE = /(?:US|CA|C|AU|A)?\s?[$£€]\s?\d[\d,]*(?:\.\d{1,2})?/;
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

  function read() {
    const found = new Map();
    for (const site of SITES) for (const a of document.querySelectorAll('a[href]')) {
      const id = a.href.match(site.re)?.[1];
      if (!id || found.has(id)) continue;
      const el = card(a, site, id);
      const text = (el.innerText || el.textContent || '').trim();
      const lines = text.split('\n').map(s => s.replace(/opens in a new window or tab/i, '').replace(/^\s*new listing\s*/i, '').trim()).filter(s => s && !JUNK.test(s));
      const img = [...el.querySelectorAll('img')].find(i => /^https:/.test(i.currentSrc || i.src) && (i.width > 60 || i.naturalWidth > 60 || !i.complete)) || el.querySelector('img');
      const words = lines.filter(l => !PRICE.test(l) || l.replace(PRICE, '').trim().length > 12);
      const clean = t => t?.replace(/opens in a new window or tab/i, '').replace(/^\s*new listing\s*/i, '').trim();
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
        place: site.src === 'facebook' ? (site.post ? 'Group post' : lines.slice(at + 1).find(l => /,\s?[A-Z]{2}$/.test(l)) || 'Marketplace') : undefined,
      });
    }
    return [...found.values()];
  }

  const sent = new Set();
  let first = true, timer;
  function report(final) {
    const all = read(), fresh = all.filter(i => !sent.has(i.src + i.id));
    fresh.forEach(i => sent.add(i.src + i.id));
    const blocked = !all.length && /captcha|robot|verify|security measure|pardon our interruption|attention required|just a moment|error page|access denied|forbidden/i.test(document.title);
    if (fresh.length || final || blocked) {
      try { chrome.runtime.sendMessage({ type: 'reader:items', items: fresh, final: !!final, blocked, site: SITES[0]?.src }).catch(() => {}); }
      catch { observer.disconnect(); } // the extension was updated; this copy is retired
    }
    first = false;
  }
  const observer = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(report, first ? 600 : 1500); });
  observer.observe(document.body, { childList: true, subtree: true });
  report();
  setTimeout(() => report(true), 8000);
})();
