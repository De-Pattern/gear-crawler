import { jobs, runJob, finish, fromReader, rates, SOURCE_NAMES } from './lib/sources.js';
import { getSettings, load, save } from './lib/store.js';

// Everything that changes alerts or finds goes through one queue, so a page
// being read and a scheduled check cannot overwrite each other.
let queue = Promise.resolve();
const locked = fn => (queue = queue.then(fn, fn));

const STORE_GAP = 3 * 36e5; // stores that need a page opened
const SHOP_GAP = 2 * 36e5; // shops change slowly, so check them at most every 2 hours
const SEEN_MAX = 6000, FINDS_MAX = 400;

async function badge() {
  const n = (await load('finds', [])).filter(f => !f.read).length;
  await chrome.action.setBadgeBackgroundColor({ color: '#FF4896' });
  await chrome.action.setBadgeTextColor({ color: '#000000' });
  await chrome.action.setBadgeText({ text: n ? (n > 99 ? '99+' : String(n)) : '' });
}

async function schedule() {
  const { interval } = await getSettings();
  const a = await chrome.alarms.get('check');
  if (!a || a.periodInMinutes !== interval) await chrome.alarms.create('check', { periodInMinutes: interval, delayInMinutes: Math.min(1, interval) });
}

// Records what a place returned for an alert; returns the listings that are new.
// The first answer from each place is the starting point, not a pile of alerts.
async function record(alertId, results) {
  return locked(async () => {
    const alerts = await load('alerts', []), alert = alerts.find(a => a.id === alertId);
    if (!alert) return [];
    const seen = new Set(alert.seen), fresh = [];
    for (const { place, items } of results) {
      // A page loads more as you scroll, so its first ten minutes all count as the starting point.
      const at = alert.primed[place], primed = at && (!place.startsWith('page:') || Date.now() - at > 6e5);
      for (const i of items) {
        if (seen.has(i.key)) continue;
        seen.add(i.key);
        const old = i.posted && i.posted < alert.created - 864e5;
        if (primed && !old) fresh.push({ ...i, alertId, alertName: alert.name, at: Date.now(), read: false });
      }
      alert.primed[place] ||= Date.now();
    }
    alert.seen = [...seen].slice(-SEEN_MAX);
    const finds = await load('finds', []);
    const known = new Set(finds.map(f => f.key));
    const add = fresh.filter(f => !known.has(f.key));
    await save({ alerts, finds: [...add, ...finds].slice(0, FINDS_MAX) });
    await badge();
    return add;
  });
}

async function announce(list) {
  if (!list.length || !(await getSettings()).notify) return;
  const one = list.length === 1;
  chrome.notifications.create('finds:' + Date.now(), {
    type: 'basic', iconUrl: 'icons/128.png',
    title: one ? list[0].title : `${list.length} new listings`,
    message: one ? `${list[0].price || 'No price'}, ${SOURCE_NAMES[list[0].src] || list[0].place}`
      : list.slice(0, 3).map(f => `${f.price} ${f.title}`).join('\n'),
  });
}

async function checkAlert(alert, s) {
  const now = Date.now(), shopsDue = now - (alert.shopsAt || 0) > SHOP_GAP;
  const storesDue = s.tabAlerts && now - (alert.storesAt || 0) > STORE_GAP;
  const todo = jobs(s, alert.q).filter(j => (j.tab ? storesDue && !['gshop', 'gweb'].includes(j.id) : j.group !== 'shops' || shopsDue));
  const results = [], problems = [];
  const work = [...todo];
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let j; (j = work.shift());) {
      try {
        const r = await runJob(j, alert.q, s, { alert: true });
        if (!r.skipped) results.push({ place: j.id, items: r.items });
      } catch (e) { problems.push(j.name); }
    }
  }));
  const hidden = new Set(await load('hidden', []));
  results.forEach(r => (r.items = r.items.filter(i => !hidden.has(i.key))));
  const fresh = await record(alert.id, results);
  await locked(async () => {
    const alerts = await load('alerts', []), a = alerts.find(x => x.id === alert.id);
    if (!a) return;
    a.lastRun = Date.now(); a.problems = problems;
    if (shopsDue) a.shopsAt = now;
    if (storesDue) a.storesAt = now;
    await save({ alerts });
  });
  return fresh;
}

let running = null;
const checkAll = () => (running ||= (async () => {
  try {
    const s = await getSettings(), fresh = [];
    for (const a of await load('alerts', [])) if (!a.paused) fresh.push(...await checkAlert(a, s));
    await announce(fresh);
    return fresh.length;
  } finally { running = null; }
})());

async function pageItems(items) {
  const s = await getSettings();
  if (!s.readPages || !items.length) return;
  const raw = fromReader(items, s), r = await rates(), fresh = [];
  for (const a of await load('alerts', [])) {
    if (a.paused) continue;
    const hits = finish(raw, a.q, r);
    if (hits.length) fresh.push(...await record(a.id, [{ place: 'page:' + items[0].src, items: hits }]));
  }
  await announce(fresh);
}

const handlers = {
  'reader:items': m => pageItems(m.items || []),
  'alert:save': m => locked(async () => {
    const alerts = await load('alerts', []);
    const old = alerts.find(a => a.id === m.alert.id);
    if (old) {
      if (JSON.stringify(old.q) !== JSON.stringify(m.alert.q)) Object.assign(old, { primed: {}, shopsAt: 0, storesAt: 0, created: Date.now() });
      Object.assign(old, m.alert);
    } else alerts.unshift({ created: Date.now(), seen: [], primed: {}, ...m.alert });
    await save({ alerts });
  }).then(async () => {
    const a = (await load('alerts', [])).find(x => x.id === m.alert.id);
    if (a && !a.paused) checkAlert(a, await getSettings()).then(announce);
  }),
  'alert:remove': m => locked(async () => {
    await save({ alerts: (await load('alerts', [])).filter(a => a.id !== m.id), finds: (await load('finds', [])).filter(f => f.alertId !== m.id) });
    await badge();
  }),
  'finds:read': m => locked(async () => {
    const finds = await load('finds', []);
    finds.forEach(f => { if (!m.keys || m.keys.includes(f.key)) f.read = true; });
    await save({ finds }); await badge();
  }),
  'finds:clear': () => locked(async () => { await save({ finds: [] }); await badge(); }),
  'alerts:check': () => checkAll(),
  'settings:changed': () => schedule(),
};

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  // Web pages can only report listings; everything else must come from our own pages.
  const own = !sender.tab || sender.url?.startsWith(chrome.runtime.getURL(''));
  if (!handlers[m.type] || (!own && m.type !== 'reader:items')) return;
  Promise.resolve(handlers[m.type](m)).then(v => reply({ ok: true, v }), e => reply({ ok: false, error: String(e.message || e) }));
  return true;
});
chrome.alarms.onAlarm.addListener(a => { if (a.name === 'check') return checkAll(); });
chrome.notifications.onClicked.addListener(id => {
  chrome.notifications.clear(id);
  chrome.tabs.create({ url: chrome.runtime.getURL('app.html#finds') });
});
chrome.runtime.onInstalled.addListener(({ reason }) => {
  schedule(); badge();
  if (reason === 'install') chrome.tabs.create({ url: chrome.runtime.getURL('app.html') });
});
chrome.runtime.onStartup.addListener(() => { schedule(); badge(); });
