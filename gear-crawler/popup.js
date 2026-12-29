import { h, load, save } from './lib/store.js';
import { itemRow } from './lib/list.js';
import { emptyQuery } from './lib/query.js';
const $ = s => document.querySelector(s);
const go = hash => { chrome.tabs.create({ url: chrome.runtime.getURL('app.html' + hash) }); window.close(); };
async function draw() {
  const finds = (await load('finds', [])).filter(f => !f.read), alerts = await load('alerts', []);
  $('#n').textContent = finds.length ? `${finds.length} new` : '';
  $('#read').hidden = !finds.length;
  $('#box').replaceChildren(finds.length
    ? h('ol', { className: 'items' }, finds.slice(0, 40).map(f => itemRow(f, {
      alertName: f.alertName, onopen: () => chrome.runtime.sendMessage({ type: 'finds:read', keys: [f.key] }),
    })))
    : h('div', { className: 'empty' }, alerts.length ? 'Nothing new since you last looked. Your alerts are still running.' : 'Run a search, then choose “Save as alert”. New listings will show up here.'));
}
$('form').onsubmit = async e => {
  e.preventDefault();
  const q = emptyQuery(); q.rows[0].text = $('#q').value.trim();
  if (!q.rows[0].text) return;
  await save({ lastQuery: q }); go('#run');
};
$('#full').onclick = () => go('#search');
$('#all').onclick = () => go('#finds');
$('#read').onclick = async () => { await chrome.runtime.sendMessage({ type: 'finds:read' }); draw(); };
draw();
