/* TEAM value case: the logic behind the three steps, with no DOM. Loaded by index.html (window.ValueCase) and by selfcheck.js (require).
 * No reconciliation math lives here: every dollar comes from ../team-calculator/build/engine.js (reconcile, leverSavings). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../team-calculator/build/engine.js'));
  else root.ValueCase = factory(root.TEAMEngine);
})(typeof self !== 'undefined' ? self : this, function (ENG) {
'use strict';
const {CATS, TRACKS, STATE2DIV, LEVER_DEF, UNIT, SETTING, eligible} = ENG;
const PY = 2; /* performance year 2 = calendar 2027, priced from CMS's PY2 preliminary target prices */
const DRAFT = false; /* Jay approved the re-spaced bands and the positioning lines on 2026-12-30; set true to show the draft labels again */

/* what the product changes -> the engine lever it moves. field is the rate in S.levers, part is the leverSavings line. */
const MEASURES = {
  ra:   {field: 'ra',   part: 'ra',  label: 'Readmissions',                  noun: 'readmissions',                       unit: '%',     rate: 'readmission rate'},
  ssi:  {field: 'ssi',  part: 'ssi', label: 'Surgical site infection',       noun: 'surgical site infections',           unit: '%',     rate: 'surgical site infection rate'},
  vte:  {field: 'vte',  part: 'vte', label: 'Blood clots',                   noun: 'blood clots',                        unit: '%',     rate: 'blood clot rate'},
  days: {field: 'days', part: 'snf', label: 'Nursing facility days',         noun: 'nursing facility days',              unit: ' days', rate: 'nursing facility stay'},
  irf:  {field: 'irf',  part: 'irf', label: 'Discharge to inpatient rehab',  noun: 'discharges to inpatient rehab',      unit: '%',     rate: 'share discharged to inpatient rehab'},
  cqs:  {label: 'Quality score', noun: 'the composite quality score', unit: ' points', rate: 'composite quality score'}
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/* shortcut: this is a port of derivePublic and applyPublic from ../team-calculator/build/app.js, which is bound to that page's DOM and cannot be loaded here.
 * selfcheck.js runs the calculator's own derivePublic beside this for every hospital, so a change there that is not made here fails the check. Upgrade: move both functions into engine.js and delete this one. */
/* state: the participant list's state code, which sets the pricing region (three thin hospital records carry no state of their own) */
function prefill(E, HM, ccn, state) {
  const h = HM.h[ccn]; if (!h) return null;
  const st0 = state || h.st;
  const HN = HM.nat, rt = h.rt || {}, cx = h.cx || {}, q = h.q || {};
  const S = E.defaultState(STATE2DIV[st0] || 2);
  S.py = PY;
  const counts = Object.assign({}, h.ip || {});
  if (h.op) counts['470-OP'] = h.op;
  let rp = 1; if (h.beds >= 851) rp += .02; else if (h.beds >= 501) rp += .01; else if (h.beds != null && h.beds <= 250) rp -= .01;
  if (h.sn) rp += .01; if (h.dual != null && HN.dual != null) rp += (h.dual - HN.dual) * .25;
  S.risk = +clamp(rp, .94, 1.06).toFixed(2);
  S.sn = !!h.sn; S.rural = !!h.rural;
  if (HN.snfday && HN.snfday[st0]) S.levers.unit.snfDay = HN.snfday[st0];
  let Eall = 0, El = 0;
  CATS.forEach(c => {
    const st = S.cats[c.key]; let n = 0, nIp = 0, tsum = 0;
    c.drgs.forEach(d => { const k = counts[d[0]] || 0; st.counts[d[0]] = k; n += k; if (d[0] !== '470-OP') { nIp += k; tsum += k * E.price(d[0], S.region, PY); } });
    Eall += nIp; if (c.key === 'lejr') El = nIp;
    st.on = n > 0; st.lowvol = n > 0 && n * 3 <= 30; st.src = 'derived';
    const avgT = nIp ? tsum / nIp : E.price(c.drgs[Math.min(1, c.drgs.length - 1)][0], S.region, PY);
    const sh = SETTING[c.key], pac = rt.pac ? 100 * (sh[2] / (sh[0] + sh[1] + sh[2])) * (rt.pac - 1) : 0;
    let extra = null;
    if (c.key === 'lejr' && q.ehkp != null && q.ehke != null) extra = (q.ehkp - q.ehke) / 100 * UNIT.readmit;
    else if (c.key === 'cabg' && q.ecbp != null && q.ecbe != null) extra = (q.ecbp - q.ecbe) / 100 * UNIT.readmit;
    else if (q.e6 != null) extra = (q.e6 - 1) * (LEVER_DEF[c.key].ra / 100) * UNIT.readmit;
    if (c.key === 'bowel' && rt.ssi != null) extra = (extra || 0) + (rt.ssi - 1) * 0.10 * UNIT.ssi;
    const sig = (extra != null && avgT) ? +(extra / avgT * 100).toFixed(1) : 0;
    const shift = (c.key === 'lejr' && q.phk != null && HN.phkdiv && HN.phkdiv[S.region])
      ? +clamp((q.phk / HN.phkdiv[S.region] - 1) * 100, -20, 20).toFixed(1)
      : +clamp(pac + sig, -20, 20).toFixed(1);
    st.spend = Math.round(E.catCalc(c, Object.assign({}, st, {spend: null}), S.region, S.risk, null, PY).target * (1 + shift / 100));
    const d = LEVER_DEF[c.key], L = {snf: d.snf, days: d.days, irf: d.irf, ra: d.ra, ssi: d.ssi, vte: d.vte};
    if (rt.snf) L.snf = +Math.min(90, d.snf * clamp(rt.snf, .5, 1.8)).toFixed(1);
    if (rt.days) L.days = +(d.days * clamp(rt.days, .7, 1.4)).toFixed(1);
    if (rt.irf) L.irf = +(d.irf * clamp(rt.irf, .3, 2)).toFixed(1);
    if (c.key === 'lejr' && q.rhk != null) L.ra = q.rhk; else if (c.key === 'cabg' && q.rcb != null) L.ra = q.rcb; else if (rt.ip) L.ra = +(d.ra * clamp(rt.ip, .6, 1.6)).toFixed(1);
    if (c.key === 'bowel' && rt.ssi != null) L.ssi = +(d.ssi * clamp(rt.ssi, .3, 2.5)).toFixed(1);
    if (rt.vte) L.vte = +(d.vte * clamp(rt.vte, .4, 2)).toFixed(2);
    S.levers.cur[c.key] = L; S.levers.tgt[c.key] = Object.assign({}, L);
  });
  /* PY2 on: PSI 90 is out; the three safety measures that replace it have no public hospital scores, so each sits at 50 (same as the calculator's cqs2) */
  const rd = cx.readm ?? 50;
  S.cqs = Math.round(Eall ? (Eall * rd + 3 * Eall * 50 + El * 50) / (4 * Eall + El) : (rd + 200) / 5);
  S.track = S.sn ? 1 : S.rural ? 2 : 3; /* an assumption the rep can change: the hospital's own election is not public */
  return S;
}
const tracksOpen = S => [1, 2, 3].filter(t => eligible(t, PY, S.sn, S.rural).ok);
const episodes = (S, key) => Object.values(S.cats[key].counts).reduce((a, b) => a + b, 0);

/* Step 1. Returns {ok:true} or {ok:false, why}. episode: a CATS key or 'none'; S: prefill() result or null when the hospital is not on the list; measure: a MEASURES key or 'none'. */
function relevance(episode, S, measure) {
  if (episode === 'none') return {ok: false, why: 'TEAM covers five surgical episodes only, so a product used outside them does not touch a hospital\'s TEAM result.'};
  if (!S) return {ok: false, why: 'TEAM applies only to the hospitals CMS selected, so a hospital off the list has no TEAM result to move.'};
  if (measure === 'none') return {ok: false, why: 'TEAM settles on what Medicare pays for the episode and on quality, so a product that changes neither (a lower price, for example) does not change the result.'};
  if (!episodes(S, episode)) return {ok: false, why: 'The public Medicare file shows no ' + CATS.find(c => c.key === episode).label.toLowerCase() + ' volume at this hospital (counts under 11 are withheld), so there is nothing to run.'};
  return {ok: true};
}

/* Step 2. Two reconcile runs and their difference. claim: percent reduction in the measure (or points gained, for cqs); share: percent of the hospital's episodes the product is used in. */
function impact(E, S, episode, measure, claim, share) {
  const m = MEASURES[measure], cur = S.levers.cur[episode];
  const base = E.reconcile(S, {levers: false});
  let withP, from, to;
  if (measure === 'cqs') { /* hospital-wide score: the share of episodes and the realization factor do not apply */
    from = S.cqs; to = clamp(S.cqs + claim, 0, 100);
    withP = E.reconcile(S, {levers: false, cqs: to});
  } else {
    from = cur[m.field]; to = from * (1 - clamp(claim, 0, 100) / 100 * clamp(share, 0, 100) / 100);
    const S2 = Object.assign({}, S, {levers: Object.assign({}, S.levers, {tgt: Object.assign({}, S.levers.tgt, {[episode]: Object.assign({}, cur, {[m.field]: to})})})});
    withP = E.reconcile(S2, {levers: true, leverCats: [episode], leverParts: [m.part]});
  }
  const n = measure === 'cqs' ? base.eps : episodes(S, episode);
  const diff = withP.npra - base.npra, T = TRACKS[S.track];
  const notes = [];
  if (withP.capHit === 'gain') notes.push(base.capHit === 'gain'
    ? 'This hospital is already at its stop-gain limit (' + T.gain * 100 + ' percent of its aggregated target) without the product, so the product adds nothing to the payment.'
    : 'With the product the result reaches the stop-gain limit (' + T.gain * 100 + ' percent of the aggregated target), so part of the improvement is not paid.');
  if (base.capHit === 'loss') notes.push(withP.capHit === 'loss'
    ? 'This hospital is past its stop-loss limit (' + T.loss * 100 + ' percent of its aggregated target) with or without the product, so the repayment does not change.'
    : 'Without the product the repayment is held at the stop-loss limit (' + T.loss * 100 + ' percent of the aggregated target), so only part of the improvement shows in the result.');
  if (S.track === 1 && base.recon < 0) notes.push(withP.recon <= 0
    ? 'On Track 1 a hospital that spends over its target owes nothing. This one stays over target with the product, so its result is zero either way.'
    : 'On Track 1 a hospital that spends over its target owes nothing, so only the part of the improvement that lifts it above target is paid.');
  return {base, withP, diff, perEp: n ? diff / n : 0, n, from, to, share: base.aggT ? diff / base.aggT : 0, notes, capped: !!(withP.capHit || base.capHit)};
}

/* The score. Bands: the change in the hospital's result as a percent of its aggregated target. Lower edge of each score from 2 to 10.
 * Re-spaced 2026-12-30 (Jay) from the reference set: a 20 percent reduction used in half the cases, for every hospital, surgery and outcome measure.
 * In that set about one run in ten scores 8 or higher; selfcheck.js holds that true, so re-space again if the data moves it. */
const BANDS = [0.005, 0.01, 0.02, 0.035, 0.06, 0.1, 0.175, 0.3, 0.5];
function score(shareOfTarget) { const p = shareOfTarget * 100; return p <= 0 ? 1 : 1 + BANDS.filter(b => p >= b).length; }

/* Step 3. Buyer from the measure and the track. Lines approved by Jay 2026-12-30. */
function positioning(measure, track) {
  const twoSided = track !== 1;
  if (measure === 'cqs') return {buyer: 'Quality lead', why: 'The quality score is theirs, and it raises or trims whatever TEAM pays or collects.'};
  if (measure === 'ssi' || measure === 'vte') return {buyer: 'Value analysis committee', why: 'A product that prevents a complication is approved there' + (twoSided ? ', and on a two-sided track the committee will want finance to see the figure too.' : '.')};
  if (twoSided) return {buyer: 'Chief financial officer', why: 'On ' + TRACKS[track].name + ' the hospital can owe CMS money, so the figure is a finance question first.'};
  return {buyer: 'Service line director', why: 'On Track 1 there is no repayment, so the person who runs the episode and its discharge plan owns the upside.'};
}
const DONTS = [
  'Do not pitch a lower device price as a TEAM benefit. TEAM counts what Medicare pays for the episode, not what the hospital pays for the device.',
  'Never promise savings. The figure is an estimate from public data and the engine\'s assumptions.',
  'Show the reduction as the company\'s claim, with its source, not as a result the hospital will get.'
];

return {PY, DRAFT, MEASURES, BANDS, DONTS, prefill, tracksOpen, episodes, relevance, impact, score, positioning};
});
