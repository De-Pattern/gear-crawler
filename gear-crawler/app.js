import { emptyQuery, isEmpty, describe, parseRow, compile, samePlace, upgrade, newRow, OPS, opOf, modesFor } from './lib/query.js';
import { jobs, runJob, openLinks, fromReader, finish, rates, SHOPS, STORES, SOURCE_NAMES, withoutRepeats, detectShop } from './lib/sources.js';
import { h, load, save, getSettings, ago } from './lib/store.js';
import { itemRow } from './lib/list.js';

const $ = s => document.querySelector(s);
const send = (type, o = {}) => chrome.runtime.sendMessage({ type, ...o });
let hidden = new Set(await load('hidden', []));
let total = 0; // places being searched, for the progress bar
let q = upgrade(await load('lastQuery', {}));
let s = await getSettings();
let items = [], shown = 100, filter = null, runId = 0, state = new Map(), liveQuery = null, editing = null;

function toast(text) { const t = $('#toast'); t.textContent = text; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 3200); }

document.querySelectorAll('.fold').forEach(b => (b.onclick = () => {
  const shut = b.closest('.win').classList.toggle('shut'), name = b.previousElementSibling.textContent;
  b.title = shut ? 'Expand' : 'Collapse'; b.setAttribute('aria-label', `${b.title} ${name}`);
}));

/* ---------- sections ---------- */
const SECTIONS = ['search', 'finds', 'alerts', 'settings'];
function route() {
  let name = location.hash.slice(1);
  if (name === 'run') { history.replaceState(0, '', '#search'); name = 'search'; run(); }
  if (!SECTIONS.includes(name)) name = 'search';
  if ($('#' + name).hidden) scrollTo(0, 0);
  for (const x of SECTIONS) $('#' + x).hidden = x !== name;
  document.querySelectorAll('nav a').forEach(a => a.hash === '#' + name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  ({ finds: drawFinds, alerts: drawAlerts, settings: drawSettings })[name]?.();
}
addEventListener('hashchange', route);

document.body.append(h('datalist', { id: 'stores' }, ['Craigslist', 'Reverb', 'eBay', 'Goodwill', 'OfferUp', ...STORES.map(x => x.name), ...s.customStores.map(x => x.name), ...SHOPS.map(x => x.name)].map(value => h('option', { value }))));

/* ---------- search form ---------- */
const MODES = { words: 'All these words', phrase: 'This exact phrase', any: 'Any of these words' };
function setOp(r, op) {
  r.op = op;
  if (opOf(r).place) return;
  if (!modesFor(r).includes(r.mode)) r.mode = opOf(r).not && opOf(r).where !== 'is' ? 'any' : 'phrase';
}
function drawRows(focus) {
  $('#rows').replaceChildren(...q.rows.map((r, n) => {
    const { not, place } = opOf(r); // an exclusion always applies to the whole search, so it has no OR
    return h('div', { className: `row${n && r.join === 'OR' && !not && !place ? ' or' : ''}${n ? '' : ' first'}` },
      !n ? h('span', { className: 'join' }, 'Find') : not || place ? h('span', { className: 'join' }, 'AND')
        : h('select', { className: 'join', 'aria-label': 'Join with the field above', onchange: e => { r.join = e.target.value; drawRows(); changed(); } },
          ['AND', 'OR'].map(v => h('option', { value: v, selected: r.join === v }, v))),
      h('select', { className: 'op', 'aria-label': 'Includes, is or is not', onchange: e => { setOp(r, e.target.value); drawRows(n); changed(); } },
        Object.entries(OPS).map(([v, o]) => h('option', { value: v, selected: r.op === v }, o.label))),
      !place && h('select', { className: 'mode', 'aria-label': 'How to read the words', onchange: e => { r.mode = e.target.value; drawRows(n); changed(); } },
        modesFor(r).map(v => h('option', { value: v, selected: r.mode === v }, MODES[v]))),
      h('input', { type: 'text', className: 'text', value: r.text, 'aria-label': 'Search words', spellcheck: false,
        list: place && !opOf(r).page ? 'stores' : null,
        placeholder: place ? (opOf(r).page ? 'reverb.com/item/12345, /accessories/' : 'Amazon, guitarcenter.com') : not ? (r.mode === 'phrase' ? 'parts only' : 'broken lid "dust cover"') : { words: n ? '"exact phrase" word -minus' : 'elektron digitone', phrase: 'digitone keys', any: 'digitone syntakt digitakt' }[r.mode],
        oninput: e => { r.text = e.target.value; changed(); } }),
      q.rows.length > 1 && h('button', { type: 'button', className: 'x', 'aria-label': 'Remove this field', title: 'Remove this field', onclick: () => { q.rows.splice(n, 1); drawRows(); changed(); } }, '✕'));
  }));
  if (focus != null) $('#rows').children[focus]?.querySelector('.text').focus();
}
function drawForm() {
  drawRows();
  $('#cond').value = q.condition; $('#condOp').value = q.condOp; $('#op').value = q.price.op;
  $('#min').value = q.price.min ?? ''; $('#max').value = q.price.max ?? '';
  $('#area').value = q.area; $('#depth').value = q.depth; $('#miles').value = String(q.miles || s.miles);
  if (!$('#miles').value) $('#miles').value = '100';
  $('#titleOnly').checked = q.titleOnly; $('#hideExtras').checked = q.hideExtras; $('#hideParts').checked = q.hideParts;
  changed();
}
function changed() {
  const op = q.price.op;
  $('#minw').hidden = !['over', 'between', 'outside', 'is', 'isnt'].includes(op); $('#maxw').hidden = !['under', 'between', 'outside'].includes(op); $('#and').hidden = !['between', 'outside'].includes(op);
  $('#min').ariaLabel = ['is', 'isnt'].includes(op) ? 'Price' : 'Lowest price';
  $('#milesw').hidden = q.area !== 'local'; $('#zip').textContent = s.zip;
  $('#condOp').disabled = q.condition === 'any';
  const d = describe(q);
  $('#reads').textContent = d ? `Looking for: ${d}` : q.rows.some(r => parseRow(r).not.length) ? 'Add at least one word to look for.' : '';
  $('#alert').textContent = editing ? 'Update alert' : 'Save as alert';
  save({ lastQuery: q }); drawOpen();
}
const bind = (id, fn) => $(id).addEventListener('input', e => { fn(e.target); changed(); });
bind('#condOp', t => (q.condOp = t.value)); bind('#cond', t => (q.condition = t.value)); bind('#op', t => (q.price.op = t.value));
bind('#min', t => (q.price.min = t.value)); bind('#max', t => (q.price.max = t.value));
bind('#depth', t => (q.depth = t.value)); bind('#area', t => (q.area = t.value)); bind('#miles', t => (q.miles = Number(t.value)));
bind('#titleOnly', t => (q.titleOnly = t.checked)); bind('#hideExtras', t => (q.hideExtras = t.checked)); bind('#hideParts', t => (q.hideParts = t.checked));
document.querySelectorAll('[data-add]').forEach(b => (b.onclick = () => { q.rows.push(newRow(b.dataset.add)); drawRows(q.rows.length - 1); changed(); }));
$('#reset').onclick = () => { q = emptyQuery(); editing = null; runId++; items = []; state = new Map(); liveQuery = null; drawForm(); drawResults(); drawRows(0); };
$('#form').onsubmit = e => { e.preventDefault(); run(); };

function drawOpen() {
  $('#openwin').hidden = isEmpty(q);
  if (isEmpty(q)) return;
  $('#open').replaceChildren(...openLinks(q, s).map(g => {
    const btns = g.links.map(l => h('button', { type: 'button', onclick: async () => {
      if (g.copy) { await navigator.clipboard.writeText(g.copy); toast(`Copied “${g.copy}”. In Discord, press Ctrl+F and paste.`); }
      l.urls.forEach((url, n) => chrome.tabs.create({ url, active: n === 0 }));
    } }, l.name));
    if (g.group === 'Discord' && !btns.length) btns.push(h('button', { type: 'button', onclick: () => (location.hash = '#settings') }, 'Add your servers'));
    return h('div', { className: 'og' }, h('span', {}, g.group === 'More' ? 'Shops' : g.group), h('div', {}, btns));
  }));
}

/* ---------- running ---------- */
async function run() {
  if (isEmpty(q)) { $('#reads').textContent = 'Type something to look for first.'; return $('#rows .text').focus(); }
  const id = ++runId, query = structuredClone(q);
  liveQuery = query; items = []; shown = 100; filter = null; state = new Map();
  const todo = jobs(s, query);
  total = todo.length;
  for (const j of todo) {
    const g = state.get(j.group) || { name: SOURCE_NAMES[j.group] || j.name, left: 0, problems: [], notes: [] };
    g.left++; state.set(j.group, g);
  }
  drawResults();
  $('#reswin').classList.remove('shut');
  $('#reswin').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  // Pages that have to be opened go a few at a time, beside the quick lookups.
  const lane = (work, size) => Array.from({ length: size }, async () => {
    for (let j; id === runId && (j = work.shift());) {
      const g = state.get(j.group);
      try {
        const r = await runJob(j, query, s, { stopped: () => id !== runId, progress: async raw => { const list = finish(raw, query, await rates()); if (id === runId) { add(list); drawResults(); } } });
        if (id !== runId) return;
        add(r.items); if (r.note) g.notes.push(`${j.name}: ${r.note}.`);
      } catch (e) {
        if (id !== runId) return;
        g.problems.push({ text: `${j.name}: ${e.message || 'Something went wrong'}.`, url: e.url });
      }
      g.left--; drawResults();
    }
  });
  await Promise.all([...lane(todo.filter(j => !j.tab), 6), ...lane(todo.filter(j => j.tab), 8)]);
}
function add(list) {
  const have = new Map(items.map(i => [i.key, i]));
  for (const i of list) if (!have.has(i.key)) { items.push(i); have.set(i.key, i); }
}
chrome.runtime.onMessage.addListener(m => {
  if (m.type !== 'reader:items' || !m.items.length || !liveQuery || !s.readPages) return;
  const query = liveQuery;
  rates().then(r => { if (query === liveQuery) { add(finish(fromReader(m.items, s), query, r)); drawResults(); } });
});
chrome.storage.onChanged.addListener(async c => {
  if (c.finds) { drawCount(); if (!$('#finds').hidden) drawFinds(); }
  if (c.alerts && !$('#alerts').hidden) drawAlerts();
});

const groupOf = i => (i.src.startsWith('shop.') ? 'shops' : i.src);
const SORT = {
  best: (a, b) => (b.level === 'title') - (a.level === 'title') || !!b.local - !!a.local || (b.posted || 0) - (a.posted || 0),
  newest: (a, b) => (b.posted || 0) - (a.posted || 0),
  low: (a, b) => (a.usd ?? 1e12) - (b.usd ?? 1e12), high: (a, b) => (b.usd ?? -1) - (a.usd ?? -1),
};
function drawResults() {
  const all = withoutRepeats(items).filter(i => !hidden.has(i.key));
  const count = {}; all.forEach(i => (count[groupOf(i)] = (count[groupOf(i)] || 0) + 1));
  for (const k in count) if (!state.has(k)) state.set(k, { name: SOURCE_NAMES[k], left: 0, problems: [], notes: [] });
  const busy = [...state.values()].some(g => g.left), notes = [...state.values()].flatMap(g => [...g.problems, ...g.notes.map(text => ({ text }))]);
  // Places with something first; the ones with nothing are named in one line.
  const rank = ([k, g]) => (count[k] ? 0 : g.left ? 1 : 2), none = [...state].filter(([k, g]) => !g.left && !count[k] && !g.problems.length).map(([, g]) => g.name);
  $('#status').replaceChildren(...[...state].filter(([k, g]) => g.left || count[k]).sort((a, b) => rank(a) - rank(b) || (count[b[0]] || 0) - (count[a[0]] || 0)).map(([k, g]) => h('button', {
    type: 'button', className: g.left ? 'wait' : g.problems.length && !count[k] ? 'bad' : '', 'aria-pressed': String(filter === k),
    onclick: () => { filter = filter === k ? null : k; drawResults(); } }, `${g.name} ${g.left ? (count[k] || '') + '…' : count[k] || (g.problems.length ? 'needs a look' : 0)}`)),
    ...(none.length ? [h('p', { className: 'none' }, `Nothing right now at ${none.join(', ')}.`)] : []),
    ...(notes.length ? [h('details', { id: 'problems', open: notes.length < 2 }, h('summary', {}, (n => (n ? `${n} place${n > 1 ? 's' : ''} need${n > 1 ? '' : 's'} a look` : 'About these results'))([...state.values()].filter(g => g.problems.length).length)),
      notes.map(n => h('p', {}, n.text, ' ', n.url && h('a', { href: n.url, target: '_blank' }, 'Open the page'))))] : []));
  const list = all.filter(i => !filter || groupOf(i) === filter).sort(SORT[$('#sort').value]);
  $('#bar').hidden = $('#reswin').hidden = !state.size;
  $('#load').hidden = $('#stop').hidden = !busy;
  $('#load i').style.width = `${total ? Math.round(100 * (1 - [...state.values()].reduce((n, g) => n + g.left, 0) / total)) : 0}%`;
  $('#total').textContent = `${list.length.toLocaleString()} listing${list.length === 1 ? '' : 's'}${busy ? ', still searching' : ''}`;
  $('#results').replaceChildren(...(list.length || busy || !state.size ? list.slice(0, shown).map(i => itemRow(i, { menu: () => leaveOut(i) }))
    : [h('div', { className: 'empty' }, 'No listings match right now. Try fewer words, a wider price, or save this as an alert and wait for one to turn up.')]));
  $('#more').hidden = list.length <= shown;
}
$('#stop').onclick = () => { runId++; state.forEach(g => (g.left = 0)); drawResults(); toast('Stopped. Showing what was found so far.'); };
$('#sort').onchange = drawResults;
$('#more').onclick = () => { shown += 200; drawResults(); };

// "Leave out" on a result writes the matching logic field, so it can be seen and undone.
const storeOf = i => i.store || i.name || (i.src.startsWith('shop.') ? i.place : SOURCE_NAMES[i.src]) || i.src;
function exclude(op, value) {
  const row = q.rows.find(r => r.op === op);
  if (row) row.text = [row.text, value].filter(Boolean).join(', ');
  else q.rows.push({ ...newRow(), op, text: value });
  drawRows(); changed();
}
function leaveOut(i) {
  const store = storeOf(i), page = i.url.replace(/^https?:\/\/(www\.)?/, '').split(/[?#]/)[0];
  return h('div', { className: 'btns leave' }, h('span', {}, 'Leave out'),
    h('button', { type: 'button', onclick: async () => { hidden.add(i.key); await save({ hidden: [...hidden].slice(-3000) }); drawResults(); toast('Hidden for good. You can bring hidden listings back in Settings.'); } }, 'This listing'),
    i.src !== 'gshop' && h('button', { type: 'button', onclick: () => { exclude('pagenot', page); refilter(); } }, 'This web address'),
    h('button', { type: 'button', onclick: () => { exclude('storenot', store); refilter(); } }, `Everything from ${store}`));
}
// Applies changed exclusions to what is already on screen, without searching again.
function refilter() {
  liveQuery = structuredClone(q);
  const names = i => [SOURCE_NAMES[i.src], i.src, i.name, i.store, i.src.startsWith('shop.') ? i.place : null, i.src === 'gshop' ? '' : new URL(i.url).hostname];
  const { places } = compile(q), bare = u => u.toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  items = items.filter(i => places.every(p => (p.page ? p.vals.some(v => bare(i.url).includes(bare(v))) : p.vals.some(v => samePlace(v, names(i)))) !== p.not));
  drawResults();
}

/* ---------- alerts ---------- */
$('#alert').onclick = async () => {
  if (isEmpty(q)) { $('#reads').textContent = 'Type something to look for first.'; return; }
  await send('alert:save', { alert: { id: editing || crypto.randomUUID(), name: describe({ ...q, condition: 'any', price: { op: 'any' } }).slice(0, 80), q: structuredClone(q) } });
  toast(editing ? 'Alert updated.' : 'Alert saved. Listings that are up now are the starting point; you will hear about new ones.');
  editing = null; changed();
};
async function drawAlerts() {
  const alerts = await load('alerts', []);
  $('#alerts').replaceChildren(h('div', { className: 'head' }, h('div', {}, h('h2', {}, 'Alerts'), h('p', {}, `Checked every ${s.interval} minutes while Chrome is open. Synth shops every 2 hours.`)),
    alerts.length > 0 && h('button', { onclick: async e => { e.target.disabled = true; e.target.textContent = 'Checking…'; const r = await send('alerts:check'); toast(r?.v ? `${r.v} new listing${r.v > 1 ? 's' : ''}.` : 'Nothing new.'); drawAlerts(); } }, 'Check now')),
    ...alerts.map(a => h('div', { className: 'al' }, h('div', {}, h('h3', {}, a.name), h('p', {}, describe(a.q)),
      h('p', {}, a.paused ? 'Paused.' : a.lastRun ? `Last checked ${ago(a.lastRun)}.` : 'Checking for the first time…', a.problems?.length ? ` No answer from ${a.problems.join(', ')}.` : '')),
      h('div', { className: 'btns' },
        h('button', { onclick: () => { q = upgrade(a.q); editing = null; drawForm(); location.hash = '#run'; } }, 'Search now'),
        h('button', { onclick: () => { q = upgrade(a.q); editing = a.id; drawForm(); location.hash = '#search'; } }, 'Edit'),
        h('button', { onclick: () => send('alert:save', { alert: { id: a.id, paused: !a.paused } }) }, a.paused ? 'Resume' : 'Pause'),
        h('button', { onclick: e => { if (e.target.dataset.sure) send('alert:remove', { id: a.id }); else { e.target.dataset.sure = 1; e.target.textContent = 'Really delete?'; } } }, 'Delete')))),
    alerts.length ? '' : h('div', { className: 'empty' }, 'No alerts yet. Set up a search, then choose “Save as alert”.'));
}
async function drawFinds() {
  const finds = await load('finds', []);
  $('#finds').replaceChildren(h('div', { className: 'head' }, h('div', {}, h('h2', {}, 'New finds'), h('p', {}, 'Listings that turned up after you saved an alert.')),
    finds.length > 0 && h('div', { className: 'btns' }, h('button', { onclick: () => send('finds:read') }, 'Mark all seen'), h('button', { onclick: () => send('finds:clear') }, 'Clear list'))),
    finds.length ? h('ol', { className: 'items' }, finds.map(f => itemRow(f, { alertName: f.alertName, onopen: () => send('finds:read', { keys: [f.key] }) })))
      : h('div', { className: 'empty' }, 'Nothing yet. New matches for your alerts will land here and on the toolbar badge.'));
}
async function drawCount() { $('#count').textContent = (await load('finds', [])).filter(f => !f.read).length || ''; }

/* ---------- settings ---------- */
async function put(change) { s = { ...s, ...change }; await save({ settings: s }); send('settings:changed'); drawOpen(); }
const field = (label, key, o = {}) => h('label', {}, label, h('br'), h('input', { type: 'text', value: s[key], ...o, onchange: e => put({ [key]: o.type === 'number' ? Number(e.target.value) || s[key] : e.target.value.trim() }) }));
const check = (label, on, fn) => h('label', {}, h('input', { type: 'checkbox', checked: on, onchange: e => fn(e.target.checked) }), ' ', label);
const part = (title, note, ...kids) => h('div', { className: 'set' }, h('div', {}, h('h3', {}, title), h('p', {}, note)), h('div', {}, ...kids));
// One per line: Name | address
const lines = (key, placeholder, parse) => h('textarea', { rows: 4, placeholder, spellcheck: false, value: s[key].map(x => `${x.name} | ${x.url}`).join('\n'),
  onchange: e => put({ [key]: e.target.value.split('\n').map(l => { const [name, url] = l.includes('|') ? l.split('|').map(x => x.trim()) : ['', l.trim()]; return /^https:\/\//.test(url || '') ? parse(name, url) : null; }).filter(Boolean) }).then(() => { toast('Saved.'); drawSettings(); }) });

function drawSettings() {
  const src = (k, label) => check(label || SOURCE_NAMES[k], s.sources[k], v => put({ sources: { ...s.sources, [k]: v } }));
  const storeGrid = pick => h('div', { className: 'grid' }, [...STORES, ...s.customStores].filter(pick).map(x => check(x.name, !s.storesOff.includes(x.id), v => put({ storesOff: v ? s.storesOff.filter(i => i !== x.id) : [...s.storesOff, x.id] }))));
  $('#settings').replaceChildren(h('h2', {}, 'Settings'),
    part('Where you are', 'Used by Craigslist, eBay local pickup and Facebook Marketplace.',
      field('ZIP code', 'zip', { inputMode: 'numeric' }), 
      field('Facebook Marketplace city, as it appears in the page address', 'fbCity')),
    part('Places to search', 'Each one answers in the results list.',
      h('div', { className: 'grid' }, src('craigslist'), src('reverb'), src('ebay'), src('goodwill'), src('offerup'), src('shops'), src('stores', 'Stores below')),
      ''),
    part('Stores', 'Read from their own search pages, in background tabs that close themselves.',
      h('h3', {}, 'United States'), storeGrid(x => x.area !== 'world'), h('h3', {}, 'International'), storeGrid(x => x.area === 'world'),
      h('form', { className: 'btns', onsubmit: addStore }, h('input', { type: 'url', name: 'url', required: true, placeholder: 'https://any-store.com/search?q=synth', 'aria-label': 'Store search address' }), h('button', {}, 'Add store')),
      h('p', { className: 'hint' }, 'Works with nearly any store: search it for the word synth, then paste the address of the results page here.')),
    part('Synth shops', 'Untick any you do not want.',
      h('div', { className: 'grid' }, [...SHOPS, ...s.customShops].map(x => check(x.name, !s.shopsOff.includes(x.id), v => put({ shopsOff: v ? s.shopsOff.filter(i => i !== x.id) : [...s.shopsOff, x.id] })))),
      h('form', { className: 'btns', onsubmit: addShop }, h('input', { type: 'url', name: 'url', required: true, placeholder: 'https://another-shop.com', 'aria-label': 'Shop address' }), h('button', {}, 'Add shop')),
      h('p', { className: 'hint' }, 'Works with shops built on Shopify or WooCommerce, which is most small synth shops.')),
    part('Hidden listings', 'From “Leave out, this listing”.', h('p', { className: 'hint' }, hidden.size ? `${hidden.size} hidden.` : 'None hidden.'), hidden.size > 0 && h('button', { onclick: async () => { hidden = new Set(); await save({ hidden: [] }); toast('Hidden listings are back.'); drawSettings(); } }, 'Bring them all back')),
    part('Facebook groups', 'Each becomes a button that searches that group.', lines('fbGroups', 'Pittsburgh Synths | https://www.facebook.com/groups/12345', (name, url) => {
      const id = url.match(/facebook\.com\/groups\/([^/?#]+)/)?.[1]; return id && { name: name || id, id, url: `https://www.facebook.com/groups/${id}` }; }),
      check('Add matches from Facebook and store pages I open', s.readPages, v => put({ readPages: v })),
      h('p', { className: 'hint' }, 'Reads only what is already on your screen. Nothing on Facebook is opened, scrolled or searched without your click.')),
    part('Discord servers', 'Each becomes a button. It copies your search and opens the channel.', lines('discords', 'Synth Swap | https://discord.com/channels/123/456', (name, url) => /^https:\/\/(\w+\.)?discord\.com\/channels\//.test(url) && { name: name || 'Discord', url })),
    part('Your own buttons', 'Any site with a search page. Put {q} where the words go.', lines('extraLinks', 'Elektronauts | https://www.elektronauts.com/search?q={q}', (name, url) => ({ name: name || new URL(url).hostname, url }))),
    part('Alerts', 'Alerts run while Chrome is open.',
      h('label', {}, 'Check every ', h('select', { onchange: e => put({ interval: Number(e.target.value) }) }, [15, 30, 60, 180].map(n => h('option', { value: n, selected: s.interval === n }, n < 60 ? `${n} minutes` : `${n / 60} hour${n > 60 ? 's' : ''}`)))),
      check('Show a desktop notification too', s.notify, v => put({ notify: v })),
      check('Check eBay and the stores too, every 3 hours, in background tabs', s.tabAlerts, v => put({ tabAlerts: v })),
      h('p', { className: 'hint' }, 'Leave this off and alerts still cover Craigslist, Reverb, Goodwill, OfferUp and the synth shops. Google Shopping is never checked automatically.')),
    part('Keys', 'Optional. Saved on this computer only.',
      h('p', { className: 'hint' }, 'A free eBay developer key lets alerts check eBay directly. Get one at ', h('a', { href: 'https://developer.ebay.com/my/keys', target: '_blank' }, 'developer.ebay.com'), '.'),
      field('eBay App ID', 'ebayId', { autocomplete: 'off' }), field('eBay Cert ID', 'ebaySecret', { type: 'password', autocomplete: 'off' }),
      h('p', { className: 'hint' }, 'A Brave Search key adds whole-web results to the list. Google is closing its own version to everyone on January 1, 2027. Get one at ', h('a', { href: 'https://brave.com/search/api/', target: '_blank' }, 'brave.com'), '.'),
      field('Brave Search key', 'braveKey', { type: 'password', autocomplete: 'off' })));
}
async function addStore(e) {
  e.preventDefault();
  const raw = e.target.url.value, u = new URL(raw);
  if (u.protocol !== 'https:') return toast('Use an address that starts with https.');
  if (!/synth|\{q\}/i.test(raw)) return toast('Search that store for the word synth first, then paste the address of the results.');
  if (!(await chrome.permissions.request({ origins: [u.origin + '/*'] }))) return toast('Store not added. Chrome needs your OK to read it.');
  const id = u.hostname.replace(/^www\./, '');
  if (STORES.some(x => x.id === id)) return toast('That store is already in the list.');
  await put({ customStores: [...s.customStores.filter(x => x.id !== id), { id, name: id, url: raw.includes('{q}') ? raw : raw.replace(/synth/i, '{q}'), kind: 'market', area: 'us', custom: true }] });
  toast(`${id} added.`); drawSettings();
}
async function addShop(e) {
  e.preventDefault();
  const input = e.target.url, u = new URL(input.value), base = u.origin;
  if (u.protocol !== 'https:') return toast('Use an address that starts with https.');
  if (!(await chrome.permissions.request({ origins: [base + '/*'] }))) return toast('Shop not added. Chrome needs your OK to search it.');
  toast('Checking the shop…');
  const kind = await detectShop(base);
  if (!kind) return toast('That shop cannot be searched directly. Add it under “Your own buttons” instead.');
  const name = u.hostname.replace(/^www\./, '');
  await put({ customShops: [...s.customShops.filter(x => x.base !== base), { id: 'x-' + name, name, base, kind, currency: 'USD' }] });
  toast(`${name} added.`); drawSettings();
}

drawForm(); drawCount(); route();
