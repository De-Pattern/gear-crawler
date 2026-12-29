import { DEFAULTS } from './sources.js';
export async function getSettings() {
  const { settings = {} } = await chrome.storage.local.get('settings');
  return { ...DEFAULTS, ...settings, sources: { ...DEFAULTS.sources, ...settings.sources } };
}
export const load = async (key, fallback) => (await chrome.storage.local.get(key))[key] ?? fallback;
export const save = o => chrome.storage.local.set(o);
export const safeUrl = u => (/^https?:\/\//i.test(u || '') ? u : null);

export function ago(ts) {
  if (!ts || isNaN(ts)) return '';
  const m = Math.max(0, (Date.now() - ts) / 6e4);
  if (m < 60) return `${Math.max(1, Math.round(m))} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} hr ago`;
  const d = Math.round(m / 1440);
  return d < 60 ? `${d} day${d > 1 ? 's' : ''} ago` : `${Math.round(d / 30)} months ago`;
}
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...kids.flat().filter(x => x != null && x !== false && x !== ''));
  return el;
}
