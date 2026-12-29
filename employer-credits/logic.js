// Which rows show for a set of answers, and in what order. No DOM here, so test.mjs can import it.
const RANK = { qualifies: 0, may: 1, large: 0, medium: 1, small: 2 }; // fit and size
const EFFORT = { low: 0, medium: 1, high: 2 };
const TIPS = ['no', 'food', 'beauty', 'other'];
const RET = ['none', 'noauto', 'auto', 'sep', 'notsure'];
const BEN = ['hsa', 'fsa', 'dcfsa', 'edu', 'commuter'];
const has401k = r => r === 'noauto' || r === 'auto';

// Row id -> does it show for these answers. Rows 1 to 3 are open to any employer.
const SHOWS = {
  1: () => true,
  2: () => true,
  3: () => true,
  4: a => a.w <= 100 && (a.ret === 'none' || a.ret === 'notsure'),
  5: a => a.w <= 100 && a.ret !== 'auto',
  6: a => a.tips === 'food' || a.tips === 'beauty',
  9: a => a.b.includes('hsa'),
  10: a => a.b.includes('fsa'),
  11: a => a.b.includes('dcfsa'),
  12: a => a.b.includes('edu'),
  13: a => a.b.includes('commuter'),
  16: a => a.tips !== 'no' || a.ot,
  17: a => a.c,
  18: a => has401k(a.ret) || a.ret === 'notsure',
  19: a => a.ret !== 'none',
};

// Answers from the page address. Anything outside the known choices falls back to "no", so a
// hand-edited link cannot put its own text on the page. Returns null until a headcount is given.
export function parse(search) {
  const p = new URLSearchParams(search);
  const w = Math.round(Number(p.get('w')));
  if (!p.get('w') || !(w >= 1 && w <= 1000000)) return null;
  const pick = (v, list) => (list.includes(v) ? v : list[0]);
  const k = p.get('k');
  return {
    w,
    tips: pick(p.get('tips'), TIPS),
    ot: p.get('ot') === 'yes',
    c: p.get('c') === 'yes',
    ret: pick(p.get('ret'), RET),
    b: p.getAll('b').filter(v => BEN.includes(v)),
    k: k === '1' || k === '2' ? k : '',
  };
}

export function results(rules, a) {
  const shown = rules.rows.filter(r => SHOWS[r.id](a));
  const of = s => shown.filter(r => r.section === s);
  // Fit, then size, then effort. Array sort is stable, so equal rows keep the table's order.
  const look = of('look').sort((x, y) =>
    RANK[x.fit] - RANK[y.fit] || RANK[x.size] - RANK[y.size] || EFFORT[x.effort] - EFFORT[y.effort]);
  return { changed: of('changed'), look, must: of('must'), plan: a.w >= rules.fit.min_w2 };
}

export const daysSince = (iso, now = new Date()) => Math.round((now - new Date(iso + 'T00:00:00')) / 864e5);
