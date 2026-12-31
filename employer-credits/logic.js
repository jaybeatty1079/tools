// Which rows show for a set of answers, and in what order. No DOM here, so test.mjs can import it.
const RANK = { qualifies: 0, may: 1, large: 0, medium: 1, small: 2 }; // fit and size
const EFFORT = { low: 0, medium: 1, high: 2 };
const TIPS = ['no', 'food', 'beauty', 'other'];
const RET = ['none', 'noauto', 'auto', 'sep', 'notsure'];
const BEN = ['hsa', 'fsa', 'dcfsa', 'edu', 'commuter'];
const has401k = r => r === 'noauto' || r === 'auto';
// 50 states and DC, in the order the page lists them.
export const STATES = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado',
  CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii',
  ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky',
  LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota',
  MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire',
  NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio',
  OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota',
  TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington',
  WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
};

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
    s: Object.keys(STATES).filter(c => p.getAll('s').includes(c)), // known codes only, page order, no repeats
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

// State layer: what states.json holds for each ticked state, cut down to the answers.
// A ticked state with nothing to show goes in `none`; the page says it was not cleared, not that it has no rule.
export function stateResults(st, a) {
  const ownPlan = has401k(a.ret) || a.ret === 'sep';
  const shown = [], none = [];
  for (const code of a.s) {
    const s = st.states[code] || {};
    // The headcount is for the whole business, so it can only rule a state's threshold out, never in.
    const ret = s.ret && a.w >= s.ret.min ? { ...s.ret, exempt: ownPlan } : null;
    const lines = s.tax ? ['hsa', 'dcfsa'].filter(b => a.b.includes(b) && s.tax[b]).map(b => s.tax[b]) : [];
    const tax = lines.length ? { lines, sources: s.tax.sources } : null;
    if (ret || s.leave || tax) shown.push({ code, name: STATES[code], ret, leave: s.leave || null, tax });
    else none.push(STATES[code]);
  }
  return { shown, none };
}

export const daysSince = (iso, now = new Date()) => Math.round((now - new Date(iso + 'T00:00:00')) / 864e5);
