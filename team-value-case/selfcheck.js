/* Self-check for the TEAM value case. Run: node selfcheck.js (from this folder). The three cases are the spec's "Done when". */
const assert = require('assert');
const ENG = require('../team-calculator/build/engine.js'), V = require('./case.js');
const D = '../team-calculator/data/';
const TP = require(D + 'data_target_prices.json'), PARTS = require(D + 'data_participants.json'), HM = require(D + 'data_hospital_slim.json');
const E = ENG.createEngine(TP);
const all = PARTS.map(p => ({p, S: V.prefill(E, HM, p.ccn, p.state)})).filter(x => x.S);
assert.strictEqual(all.length, 716, 'every participant has a hospital record');

/* 0. prefill is a port of the calculator's derivePublic and applyPublic. Run the calculator's own derivePublic (cut from app.js as text, since that file needs a page) beside it for every hospital. */
const src = require('fs').readFileSync(__dirname + '/../team-calculator/build/app.js', 'utf8').match(/function derivePublic\(h\)\{[\s\S]*?\n\}\n/)[0];
const {STATE2DIV, CATS, SETTING, UNIT, LEVER_DEF} = ENG, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), HN = HM.nat, CS = {py: V.PY, region: 2};
const derive = new Function('STATE2DIV', 'S', 'CATS', 'price', 'SETTING', 'UNIT', 'LEVER_DEF', 'clamp', 'HN', src + 'return derivePublic;')(STATE2DIV, CS, CATS, (d, r) => E.price(d, r, V.PY), SETTING, UNIT, LEVER_DEF, clamp, HN);
all.forEach(({p, S}) => {
  CS.region = S.region; const dv = derive(HM.h[p.ccn]), who = p.ccn + ' ' + p.name;
  assert.strictEqual(S.cqs, dv.cqs2, who + ' quality score'); assert.strictEqual(S.risk, dv.risk, who + ' risk');
  CATS.forEach(c => {
    assert.deepStrictEqual(S.levers.cur[c.key], dv.lev[c.key], who + ' ' + c.key + ' rates');
    assert.strictEqual(S.cats[c.key].spend, Math.round(E.catCalc(c, Object.assign({}, S.cats[c.key], {spend: null}), S.region, S.risk, null, V.PY).target * (1 + dv.shift[c.key] / 100)), who + ' ' + c.key + ' spend');
    c.drgs.forEach(d => assert.strictEqual(S.cats[c.key].counts[d[0]], dv.counts[d[0]] || 0, who + ' ' + d[0] + ' count'));
  });
});
console.log('0 ok: prefill matches the calculator for all ' + all.length + ' hospitals (quality score, risk, rates, spend, volumes)');

/* 1. A price-only product stops at step 1. So do the other two stops. */
const joint = all.find(x => V.episodes(x.S, 'lejr') > 0);
assert.strictEqual(V.relevance('lejr', joint.S, 'none').ok, false, 'price only stops');
assert.match(V.relevance('lejr', joint.S, 'none').why, /price/);
assert.strictEqual(V.relevance('none', joint.S, 'ra').ok, false, 'no episode stops');
assert.strictEqual(V.relevance('lejr', null, 'ra').ok, false, 'hospital off the list stops');
assert.strictEqual(V.relevance('cabg', all.find(x => !V.episodes(x.S, 'cabg')).S, 'ra').ok, false, 'no volume stops');
assert.strictEqual(V.relevance('lejr', joint.S, 'ra').ok, true);
console.log('1 ok: price-only, no episode, off the list and no volume all stop at step 1');

/* 2. A readmission cut at a two-sided hospital: the difference equals two reconcile runs made here, straight on the engine. */
const two = all.find(x => x.S.track === 3 && V.episodes(x.S, 'lejr') > 100 && !E.reconcile(x.S, {levers: false}).capHit);
const R = V.impact(E, two.S, 'lejr', 'ra', 20, 50);
const S2 = JSON.parse(JSON.stringify(two.S));
S2.levers.tgt.lejr.ra = S2.levers.cur.lejr.ra * (1 - 0.20 * 0.50);
const a = E.reconcile(S2, {levers: false}).npra, b = E.reconcile(S2, {levers: true, leverCats: ['lejr'], leverParts: ['ra']}).npra;
assert.strictEqual(R.base.npra, a); assert.strictEqual(R.withP.npra, b);
assert.ok(Math.abs(R.diff - (b - a)) < 1e-6, 'difference equals the two runs');
assert.ok(R.diff > 0, 'a readmission cut improves a two-sided result');
assert.ok(Math.abs(R.perEp * R.n - R.diff) < 1e-6);
assert.strictEqual(two.S.levers.tgt.lejr.ra, two.S.levers.cur.lejr.ra, 'impact leaves the hospital state untouched');
console.log('2 ok: ' + HM.h[two.p.ccn].n + ', Track 3, difference $' + Math.round(R.diff).toLocaleString('en-US') + ' a year equals the two reconcile runs; score ' + V.score(R.share));

/* 3. An upside-only hospital at its cap shows the cap note. */
const capped = all.find(x => x.S.track === 1 && E.reconcile(x.S, {levers: false}).capHit === 'gain');
assert.ok(capped, 'the data holds a Track 1 hospital at its stop-gain limit');
const ep = ENG.CATS.find(c => V.episodes(capped.S, c.key) > 0).key, C = V.impact(E, capped.S, ep, 'ra', 20, 100);
assert.strictEqual(C.withP.capHit, 'gain');
assert.ok(C.notes.some(n => /stop-gain limit/.test(n)), 'cap note shown');
assert.ok(Math.abs(C.diff) < 1e-6 && V.score(C.share) === 1, 'no change at the cap scores 1');
console.log('3 ok: ' + HM.h[capped.p.ccn].n + ', Track 1 at its stop-gain limit, note: "' + C.notes[0] + '"');

/* The score rule: 1 at zero, 10 at the top band, never outside 1 to 10, never falling as the share rises. */
assert.strictEqual(V.score(0), 1); assert.strictEqual(V.score(-0.01), 1); assert.strictEqual(V.score(0.015), 10); assert.strictEqual(V.score(0.5), 10);
let last = 0; for (let s = 0; s <= 0.03; s += 0.00001) { const k = V.score(s); assert.ok(k >= last && k >= 1 && k <= 10); last = k; }
/* The printed rule: in the reference set (20 percent reduction, half the cases, the five outcome measures) about one run in ten scores 8 or higher. */
let ref = 0, top = 0; all.forEach(x => ENG.CATS.forEach(c => { if (!V.episodes(x.S, c.key)) return; ['ra', 'ssi', 'vte', 'days', 'irf'].forEach(m => { ref++; if (V.score(V.impact(E, x.S, c.key, m, 20, 50).share) >= 8) top++; }); }));
assert.ok(top / ref >= 0.08 && top / ref <= 0.12, 'about a tenth of the reference runs score 8 or higher, got ' + (top / ref * 100).toFixed(1) + ' percent');
console.log('bands ok: ' + (top / ref * 100).toFixed(1) + ' percent of ' + ref.toLocaleString('en-US') + ' reference runs score 8 or higher');
/* Every hospital, every episode, every measure runs without a NaN. */
let runs = 0; all.forEach(x => ENG.CATS.forEach(c => { if (!V.episodes(x.S, c.key)) return; Object.keys(V.MEASURES).forEach(m => { const r = V.impact(E, x.S, c.key, m, 20, 100); assert.ok(Number.isFinite(r.diff) && Number.isFinite(r.share)); runs++; }); }));
console.log('score rule ok; ' + runs.toLocaleString('en-US') + ' runs across all hospitals finite');
console.log('SELF-CHECK PASSED');
