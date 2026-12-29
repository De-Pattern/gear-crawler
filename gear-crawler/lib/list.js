import { h, ago, safeUrl } from './store.js';
import { SOURCE_NAMES } from './sources.js';
export const placeName = i => (i.src.startsWith('shop.') ? i.place : i.name || SOURCE_NAMES[i.src] || i.src);
export function itemRow(i, { onopen, alertName, menu } = {}) {
  const url = safeUrl(i.url), img = safeUrl(i.img);
  const pic = img ? h('img', { className: 'thumb', src: img, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer', onerror: e => (e.target.style.visibility = 'hidden') }) : h('span', { className: 'thumb' });
  const usd = i.cur && i.cur !== 'USD' && i.usd != null ? `about $${Math.round(i.usd).toLocaleString('en-US')}` : '';
  return h('li', { className: i.read === false ? 'unread' : '' }, pic,
    h('div', {},
      h('a', { className: 't', href: url, target: '_blank', rel: 'noopener', onclick: onopen, onauxclick: onopen }, i.title),
      h('p', { className: 'meta' }, h('strong', {}, placeName(i)),
        !i.src.startsWith('shop.') && i.src !== 'gweb' && i.place && h('span', {}, i.place),
        (i.condText || i.cond) && h('span', {}, i.condText || (i.cond === 'new' ? 'New' : 'Used')),
        i.ends && h('span', {}, `Ends in ${i.ends}`),
        i.posted && h('span', {}, `Listed ${ago(i.posted)}`),
        i.level === 'description' && h('span', {}, 'Found in the description'),
        i.src === 'gweb' && i.store && h('span', {}, i.store),
        alertName && h('span', {}, `Alert: ${alertName}`),
        menu && h('button', { type: 'button', className: 'out', 'aria-expanded': 'false', onclick: e => {
          const row = e.target.closest('li'), open = row.querySelector('.leave');
          if (open) open.remove(); else e.target.closest('div').append(menu());
          e.target.setAttribute('aria-expanded', String(!open));
        } }, 'Leave out…'))),
    h('div', { className: 'price' }, i.price || h('small', {}, i.web ? 'Price on site' : 'No price'), usd && h('small', {}, usd)));
}
