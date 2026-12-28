/* Where a month of payroll goes, with ACA off and with ACA on. Shared by the page and the Node check.
   One employee: the ACA overview's sample employee (married joint filer, $65,000 a year, paid every two weeks, California,
   shown there at the $1,600 tier), biweekly figures x 26 / 12. The overview's own page uses 2025 tables; the withholding
   here is worked out again from the 2027 tables for every tier (IRS Pub 15-T standard schedule, a current W-4 from 2020 or
   later with no adjustments; EDD Method B biweekly, married with two allowances; SDI 1.4%). That method lands within 73 cents of the overview's 2025 federal figure and within
   a cent of its California figure. A whole company: every employee paid like the sample, and
   the share who qualify enrolled. Illustrative: every employee's number is different.

   How the plan moves the money (ACA overview pages 5 to 7; the same sequence Jay set for the coin drop, 2026-11-15):
   - The tier amount comes out of the paycheck before tax into ACA Section 125, beside the other withholdings.
   - A monthly trigger event (the wellness activity) pays the tier's Wellness Reward, post-tax, on the same paycheck.
   - The rest of the tier is the employee withholding remitted to the program (ACA Plan $).
   - The company stops paying 7.65% payroll tax on the tier amount, pays the $40 ACA admin fee out of that, and keeps the rest. */
(function (root) {
  const PER = 26 / 12, r2 = (v) => Math.round(v * 100) / 100;
  const FEE = 40, FICA = 0.0765;
  // A company of this size already has a Section 125 plan: the health premium runs through it, and many employees elect
  // an FSA. The FSA here is an illustration, $100 a month, taken before tax with the plan off and with it on alike, so it
  // changes nothing the plan is credited with. The sample paycheck itself has no FSA line.
  const FSA = 100;
  // Five tiers: monthly pre-tax contribution -> the Wellness Reward (post-tax), the withholding remitted to the program, and
  // the employee's own taxes on one paycheck at that tier (federal, Social Security, Medicare, California, SDI; 2027 tables).
  const TIERS = {
    1600: { reward: 1325, plan: 275, tax: 28.96 + 101.78 + 23.8 + 1.43 + 22.98 },
    1400: { reward: 1200, plan: 200, tax: 38.19 + 107.5 + 25.14 + 3.46 + 24.27 },
    1200: { reward: 1050, plan: 150, tax: 47.42 + 113.22 + 26.48 + 5.49 + 25.57 },
    1000: { reward: 925, plan: 75, tax: 56.65 + 118.94 + 27.82 + 7.52 + 26.86 },
    675: { reward: 625, plan: 50, tax: 71.65 + 128.24 + 29.99 + 10.82 + 28.96 } };
  const LEVELS = [1600, 1400, 1200, 1000, 675], DEFAULT = 1400;
  // The sample paycheck, every two weeks: today, and with ACA at the $1,600 tier (the overview's page 9 employee, 2027 tables).
  const BW = { gross: 2500, health: 120, k401: 75, contrib: 738.46,
    taxToday: 103.68 + 147.56 + 34.51 + 17.67 + 33.32, taxPlan: TIERS[1600].tax, // the employee's federal, Social Security, Medicare, California and SDI
    homeToday: 1968.26, postTaxPlan: 1387.59, homePlan: 1999.13 };
  // The employee's own tax on each pre-tax dollar at a tier, from that tier's own column. RATE (the $1,600 one) prices only the FSA illustration.
  const rate = (level) => (BW.taxToday - TIERS[level].tax) / (level / PER), RATE = rate(1600);
  const KEYS = ['taxes', 'health', 'fsa', 'k401', 'aca', 'fee', 'company', 'bank'];
  const OFF = { taxes: r2((BW.taxToday + BW.gross * FICA) * PER - (RATE + FICA) * FSA), health: r2(BW.health * PER), fsa: FSA, k401: r2(BW.k401 * PER), aca: 0, fee: 0, company: 0, bank: r2(BW.homeToday * PER - FSA + RATE * FSA) };
  function on(level) {
    const c = level, R = rate(level);
    return { taxes: r2(OFF.taxes - R * c - FICA * c), health: OFF.health, fsa: FSA, k401: OFF.k401, aca: c, fee: FEE, company: r2(FICA * c - FEE), bank: r2(OFF.bank - c + R * c) };
  }
  const sum = (o) => KEYS.reduce((a, k) => a + o[k], 0);

  /* The numbers for one fountain: `employees` people on payroll, `qualify` percent of them enrolled, at one tier. */
  function scenario(employees, qualify, level) {
    level = TIERS[level] ? +level : DEFAULT;
    const all = Math.max(1, Math.min(5000, Math.round(+employees || 1))), enrolled = Math.round((all * qualify) / 100), ONE = on(level), T = TIERS[level];
    const off = {}, onD = {};
    for (const k of KEYS) { off[k] = r2(OFF[k] * all); onD[k] = r2(OFF[k] * all + (ONE[k] - OFF[k]) * enrolled); }
    const total = r2(sum(off)), reward = enrolled * T.reward, plan = enrolled * T.plan;
    return {
      employees: all, enrolled, level, total, dollars: { off, on: onD },
      after: { reward, plan, bank: r2(onD.bank + reward) },
      delta: { taxes: r2(off.taxes - onD.taxes), bank: r2(onD.bank + reward - off.bank), company: onD.company, fee: onD.fee, plan, reward, section125: onD.aca, invoice: r2(plan + onD.fee) },
    };
  }
  const single = (level) => scenario(1, 100, level);

  /* Self-check: the pay adds up both ways, the $1,600 figures match the sample paycheck, every tier's company figure
     matches the overview's table, and every dollar no longer paid in tax lands somewhere. */
  (function () {
    const near = (a, b, tol, what) => { if (Math.abs(a - b) > tol) throw new Error(what + ': ' + a + ' vs ' + b); };
    const s16 = single(1600);
    near(sum(s16.dollars.off), sum(s16.dollars.on), 0.05, 'same payroll both ways');
    near(s16.dollars.on.bank + FSA - RATE * FSA, BW.postTaxPlan * PER, 0.1, 'pay before the reward matches the sample, FSA aside');
    near(s16.delta.bank, (BW.homePlan - BW.homeToday) * PER, 0.1, 'take-home gain matches the sample');
    for (const [lvl, co, gain] of [[1600, 82.4, 66.89], [1400, 67.1, 99.41], [1200, 51.8, 106.88], [1000, 36.5, 139.38], [675, 11.64, 95.33]]) {
      const s = single(lvl);
      near(s.delta.bank, gain, 0.05, 'take-home gain from the tables at ' + lvl);
      near(s.delta.company, co, 0.005, 'company keeps at ' + lvl);
      near(s.delta.taxes, s.delta.plan + s.delta.fee + s.delta.company + s.delta.bank, 0.05, 'tax not paid lands somewhere at ' + lvl);
      near(s.delta.section125, s.delta.reward + s.delta.plan, 0, 'Section 125 is the reward plus Plan $ at ' + lvl);
      if (s.delta.bank <= 0) throw new Error('employee not ahead at ' + lvl);
    }
    near(single(1400).delta.invoice, 240, 0, 'invoice at 1400');
    const co = scenario(50, 80, 1400);
    near(co.enrolled, 40, 0, 'enrolled'); near(co.delta.company, 2684, 0.005, 'company at 50, 80%'); near(co.delta.invoice, 9600, 0.005, 'invoice at 50, 80%');
    near(sum(co.dollars.off), sum(co.dollars.on), 0.5, 'company payroll adds up both ways');
  })();

  const api = { TIERS, LEVELS, DEFAULT, FEE, FICA, RATE, FSA, KEYS, scenario, single };
  root.FountainModel = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
