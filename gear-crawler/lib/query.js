// Search logic: turns the search rows into a Boolean query, checks listings
// against it, and writes the version of the query each site understands.
//
// Reading order follows Google: OR binds tighter than AND, so
//   elektron AND digitone OR syntakt   means   elektron AND (digitone OR syntakt)
// Words left out with a minus sign apply to the whole search.

// How a field is applied. where: which part of the listing it looks at.
export const OPS = {
  has: { label: 'Includes' },
  hasnt: { label: 'Does not include', not: true },
  title: { label: 'Title includes', where: 'title' },
  titlenot: { label: 'Title does not include', where: 'title', not: true },
  starts: { label: 'Title starts with', where: 'starts' },
  is: { label: 'Title is', where: 'is' },
  isnt: { label: 'Title is not', where: 'is', not: true },
  store: { label: 'Store is', place: true },
  storenot: { label: 'Store is not', place: true, not: true },
  page: { label: 'Web address includes', place: true, page: true },
  pagenot: { label: 'Web address does not include', place: true, page: true, not: true },
};
const squash = t => (t || '').toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[^\p{L}\p{N}]/gu, '');
// "guitar center", "guitarcenter.com" and "guitarcenter" all name the same store.
export function samePlace(value, names) {
  const v = squash(value), short = squash(value.replace(/\.(com|net|org|co\.uk|ca|de|jp|com\.au|eu|us|io)\/?$/i, ''));
  return !!v && names.some(n => { const x = squash(n); return !!x && (x === v || x === short || (short.length > 3 && x.startsWith(short))); });
}
const bareUrl = u => (u || '').toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '');
export const opOf = r => OPS[r.op] || OPS.has;
// "All these words" only makes sense for the plain includes choices.
export const modesFor = r => (['has', 'title', undefined].includes(r.op) ? ['words', 'phrase', 'any'] : ['phrase', 'any']);

export const newRow = (join = 'AND') => ({ join, op: 'has', mode: 'words', text: '' });
export const emptyQuery = () => ({
  rows: [newRow()],
  condOp: 'is',
  condition: 'any',
  price: { op: 'any', min: null, max: null },
  titleOnly: false,
  hideExtras: false,
  hideParts: false,
  area: 'world',
  depth: 'deep',
  miles: null,
});

// Searches saved by version 1.0 used a "Leave out" type.
export function upgrade(q) {
  const out = { ...emptyQuery(), ...structuredClone(q) };
  out.rows = out.rows.map(r => (r.mode === 'not' ? { ...r, op: 'hasnt', mode: 'any' } : { op: 'has', ...r }));
  return out;
}

const ROMAN = { ii: '2', iii: '3', iv: '4', vi: '6', vii: '7', viii: '8' };
const SAME = [['synth', 'synthesizer', 'synthesiser']];

export function tokens(text) {
  return (text || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/['’]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
}
const canon = t => ROMAN[t] || t.replace(/^(mk|mark|v)(ii|iii|iv)$/, (_, a, b) => a + ROMAN[b]);

// Quoted phrases, words, minus signs, OR and |.
export function parseRow(r) {
  const { not: negative, where, place, page } = opOf(r);
  if (place) {
    const vals = (r.text || '').split(/[,\n]|\s\|\s|\sOR\s/).map(v => v.replace(/["“”]/g, '').trim()).filter(Boolean);
    // A pasted page address under "Store is not" means that page, not the whole store.
    const pages = vals.filter(v => page || /\.\w{2,}\/./.test(v)), stores = vals.filter(v => !pages.includes(v));
    return { clauses: [], not: [], places: [{ not: !!negative, page: true, vals: pages }, { not: !!negative, page: false, vals: stores }].filter(x => x.vals.length) };
  }
  const p = parseWords(r);
  if (where) p.clauses.forEach(cl => cl.forEach(t => (t.where = where)));
  return negative ? { clauses: [], not: [...p.clauses.flat(), ...p.not], places: p.places } : p;
}
function parseWords({ text = '', mode = 'words' }) {
  text = text.replace(/[“”]/g, '"').trim();
  if (!text) return { clauses: [], not: [], places: [] };
  const places = [];
  // Google's site: and -site: work inside any field.
  text = text.replace(/(^|\s)([-−–]?)site:(\S+)/gi, (_, sp, neg, v) => { places.push({ not: !!neg, page: v.includes('/'), vals: [v.replace(/"/g, '')] }); return ' '; }).trim();
  if (mode === 'phrase') {
    const raw = text.replace(/"/g, '').trim();
    return { clauses: tokens(raw).length ? [[{ raw, exact: true }]] : [], not: [], places };
  }
  const clauses = [], not = [];
  let or = false;
  for (const m of text.matchAll(/([-−–]?)"([^"]*)"?|(\S+)/g)) {
    let raw, neg = false, exact = false;
    if (m[3] !== undefined) {
      raw = m[3];
      if (raw === '|' || raw === 'OR') { or = true; continue; }
      if (raw === 'AND') continue;
      const lead = raw.match(/^[-−–](?=.)/);
      if (lead) { neg = true; raw = raw.slice(1); }
      raw = raw.replace(/[(),]/g, '');
    } else { raw = m[2].trim(); neg = !!m[1]; exact = true; }
    if (!tokens(raw).length) continue;
    const term = { raw, exact };
    if (neg || mode === 'not') not.push(term);
    else if (clauses.length && (or || mode === 'any')) clauses[clauses.length - 1].push(term);
    else clauses.push([term]);
    or = false;
  }
  return { clauses, not, places };
}

// -> { groups: [ [ row, row ], ... ], not: [term] }  groups are ANDed, rows in a group ORed
export function compile(q) {
  const groups = [], not = [], places = [];
  for (const row of q.rows) {
    const p = parseRow(row);
    not.push(...p.not); places.push(...(p.places || []));
    if (!p.clauses.length) continue;
    if (row.join === 'OR' && groups.length) groups[groups.length - 1].push(p.clauses);
    else groups.push([p.clauses]);
  }
  return { groups, not, places };
}
export const isEmpty = q => compile(q).groups.length === 0;

function variants(term, negative) {
  const base = tokens(term.raw);
  if (term.exact) return [base.join('')];
  const w = base.map(canon).join('');
  const out = new Set([w, w + 's']);
  if (!negative && w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) out.add(w.slice(0, -1));
  for (const set of SAME) if (set.includes(w) || set.includes(w.replace(/s$/, ''))) set.forEach(x => { out.add(x); out.add(x + 's'); });
  return [...out];
}

// Matches on whole words but ignores how they are split, so sh101 = SH-101 = SH 101.
function has(hay, term, negative) {
  const list = term.exact ? hay.raw : hay.canon;
  return variants(term, negative).some(v => {
    if (term.where === 'is') return list.join('') === v;
    for (let i = 0; i < (term.where === 'starts' ? 1 : list.length); i++) {
      let s = '';
      for (let j = i; j < list.length && s.length < v.length; j++) s += list[j];
      if (s === v) return true;
    }
    return false;
  });
}
const hayOf = text => { const raw = tokens(text); return { raw, canon: raw.map(canon) }; };
// body: text for terms that may match anywhere, or true when the site already checked those.
const satisfies = (c, title, body) => c.groups.every(g => g.some(row => row.every(cl => cl.some(t =>
  (t.where ? has(title, t) : body === true || has(body, t))))));

export const isParts = i => /non[- ]?functioning|for (?:parts|repair)|parts[- ]only|parts ?(?:or|and|\/|&) ?(?:repair|not working)|not working|doesn'?t work|as[- ]is\b|\bbroken\b/i.test(`${i.condText || ''} ${i.title}`);
// Item condition against "is" / "is not". Listings that do not state one stay in,
// except for parts, which has to be stated.
export function conditionOk(item, q) {
  if (q.condition === 'any') return true;
  const not = q.condOp === 'isnt';
  if (q.condition === 'parts') return isParts(item) !== not;
  return !item.cond || (item.cond === q.condition) !== not;
}
// The nearest condition a site can filter by: 'new', 'used' or 'any'.
export function siteCondition(q) {
  const not = q.condOp === 'isnt';
  if (q.condition === 'new') return not ? 'used' : 'new';
  if (q.condition === 'used') return not ? 'new' : 'used';
  return q.condition === 'parts' && !not ? 'parts' : 'any';
}

export function guessCondition(text) {
  if (/\b(used|pre-?owned|second ?hand|open[- ]box|b-?stock|refurb\w*|vintage|for parts)\b/i.test(text)) return 'used';
  if (/\b(brand new|new in box|nib|bnib|sealed)\b/i.test(text)) return 'new';
  return null;
}

// A title that is only an accessory: "Digitone lid" yes, "Digitone with lid" no.
const EXTRA = 'cables?|lid|dust ?cover|cover|decksaver|(?:hard |soft |carry |gig |travel )?case|gig ?bag|carry ?bag|bag|power supply|psu|power adapt[eo]r|adapt[eo]r|stand|manual|knobs?|key ?caps?|sticker|t-?shirt|overlay|rack ?(?:ears|kit)|wall mount|replacement|parts only|screen protector|faceplate';
const EXTRA_RE = new RegExp(`(^|[^a-z])(${EXTRA})(?![a-z])`, 'i');
export function isExtra(title, c) {
  const main = title.split(/\bwith\b|\bw\/|\+|&|\bincl\w*|\band\b/i)[0];
  const m = main.match(EXTRA_RE);
  return !!m && !c.groups.some(g => g.some(r => r.some(cl => cl.some(t => new RegExp(EXTRA_RE).test(t.raw)))));
}

// Item: { title, desc, usd, cond, siteMatched }. Returns null, or 'title' / 'description'.
export function match(item, q, c = compile(q)) {
  if (!c.groups.length) return null;
  const title = hayOf(item.title), full = hayOf(item.title + ' . ' + (item.desc || ''));
  if (c.not.some(t => has(t.where ? title : full, t, true))) return null;
  for (const p of c.places) {
    const hit = p.page ? p.vals.some(v => bareUrl(item.url).includes(bareUrl(v))) : p.vals.some(v => samePlace(v, item.names || []));
    if (hit === p.not) return null;
  }
  let level = satisfies(c, title, title) ? 'title'
    : satisfies(c, title, full) || (item.siteMatched && satisfies(c, title, true)) ? 'description' : null;
  if (!level || (q.titleOnly && level !== 'title')) return null;
  if (q.hideExtras && isExtra(item.title, c)) return null;
  if (!conditionOk(item, q)) return null;
  if (q.hideParts && item.src === 'ebay' && isParts(item)) return null;
  const { min, max } = priceRange(q);
  if ((min != null || max != null) && !item.web) {
    if (item.usd == null) return null;
    if (min != null && item.usd < min) return null;
    if (max != null && item.usd > max) return null;
  }
  const skip = priceSkip(q);
  if (skip && item.usd != null && item.usd >= skip.min && item.usd <= skip.max) return null;
  return level;
}

const n = v => (v === '' || v == null || isNaN(v) ? null : Number(v));
// "Is not" and "is not between": the prices to drop.
export function priceSkip(q) {
  const { op, min, max } = q.price || {};
  if (op === 'isnt' && n(min) != null) return { min: n(min) - 1, max: n(min) + 1 };
  if (op !== 'outside' || n(min) == null || n(max) == null) return null;
  return { min: Math.min(n(min), n(max)), max: Math.max(n(min), n(max)) };
}
export function priceRange(q) {
  const { op, min, max } = q.price || {};
  // "Is" allows a dollar either way, so $500 also finds $499.99.
  if (op === 'is' && n(min) != null) return { min: Math.max(0, n(min) - 1), max: n(min) + 1 };
  if (op === 'under') return { min: null, max: n(max) };
  if (op === 'over') return { min: n(min), max: null };
  if (op === 'between') {
    const a = n(min), b = n(max);
    return a != null && b != null && a > b ? { min: b, max: a } : { min: a, max: b };
  }
  return { min: null, max: null };
}

const quote = t => (t.exact || /\W/.test(t.raw) ? `"${t.raw}"` : t.raw);

// Plain searches for sites with no Boolean support: one per combination of the ORs.
export function plainQueries(q, cap = 6, quoted = false) {
  const { groups } = compile(q);
  let out = [[]];
  for (const g of groups) {
    const options = g.flatMap(row => row.reduce((acc, cl) => acc.flatMap(a => cl.map(t => [...a, t])), [[]]));
    out = out.flatMap(a => options.map(o => [...a, ...o])).slice(0, 64);
  }
  const all = [...new Set(out.map(ts => ts.map(t => (quoted ? quote(t) : t.raw)).join(' ')))].filter(Boolean);
  return Object.assign(all.slice(0, cap), { skipped: Math.max(0, all.length - cap) });
}

// One search string for sites that understand Boolean. or: '|' for Craigslist, ' OR ' for Google.
export function nativeQuery(q, or) {
  const { groups, not } = compile(q);
  const clause = cl => (cl.length > 1 ? `(${cl.map(quote).join(or)})` : quote(cl[0]));
  const row = r => r.map(clause).join(' ');
  return [
    ...groups.map(g => (g.length > 1 ? `(${g.map(r => (r.length > 1 ? `(${row(r)})` : r[0].map(quote).join(or))).join(or)})` : row(g[0]))),
    ...not.filter(t => !t.where).map(t => '-' + quote(t)),
  ].join(' ');
}

// eBay: (a,b) for OR, but only between single terms. Otherwise separate searches.
export function ebayQueries(q) {
  const { groups, not } = compile(q);
  const minus = not.filter(t => !t.where).map(t => ' -' + quote(t)).join('');
  if (groups.every(g => g.length === 1 || g.every(r => r.length === 1))) {
    return [groups.map(g => (g.length === 1
      ? g[0].map(cl => (cl.length > 1 ? `(${cl.map(quote).join(',')})` : quote(cl[0]))).join(' ')
      : `(${g.flatMap(r => r[0]).map(quote).join(',')})`)).join(' ') + minus];
  }
  return plainQueries(q, 4, true).map(s => s + minus);
}

export function describe(q) {
  const { groups, not, places } = compile(q);
  if (!groups.length) return '';
  const term = t => (t.exact ? `“${t.raw}”` : t.raw);
  const LEAD = { title: 'in the title: ', starts: 'title starts with ', is: 'title is ' };
  const row = r => (LEAD[r[0][0].where] || '') + r.map(cl => (cl.length > 1 ? `(${cl.map(term).join(' or ')})` : term(cl[0]))).join(' + ');
  let s = groups.map(g => (g.length > 1 ? `(${g.map(row).join(' or ')})` : row(g[0]))).join(' and ');
  const out = (w, lead) => { const l = not.filter(t => t.where === w); if (l.length) s += `, ${lead} ${l.map(term).join(' or ')}`; };
  out(undefined, 'without'); out('title', 'title without'); out('is', 'title is not');
  for (const p of places) s += `, ${p.not ? 'not ' : ''}${p.page ? 'at addresses with' : p.not ? 'from' : 'only from'} ${p.vals.join(' or ')}`;
  if (q.condition !== 'any') s += `, ${q.condOp === 'isnt' ? 'not ' : ''}${q.condition === 'parts' ? 'for parts' : q.condition}`;
  if (q.hideParts) s += ', no parts-only on eBay';
  s += { local: ', near me', us: ', in the US' }[q.area] || '';
  const { op } = q.price, lo = n(q.price.min), hi = n(q.price.max);
  if (op === 'is' && lo != null) s += `, $${lo}`;
  else if (op === 'isnt' && lo != null) s += `, not $${lo}`;
  else if (op === 'outside') { const k = priceSkip(q); if (k) s += `, not $${k.min} to $${k.max}`; }
  else {
    const { min, max } = priceRange(q);
    if (min != null && max != null) s += `, $${min} to $${max}`;
    else if (max != null) s += `, up to $${max}`;
    else if (min != null) s += `, $${min} and up`;
  }
  return s;
}
