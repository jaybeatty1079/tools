// Self-check: node test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse, results, stateResults, STATES, daysSince } from './logic.js';

const dir = new URL('.', import.meta.url);
const rules = JSON.parse(readFileSync(new URL('rules.json', dir), 'utf8'));
const ids = list => list.map(r => r.id);
const run = q => { const a = parse(q); const R = results(rules, a); return { changed: ids(R.changed), look: ids(R.look), must: ids(R.must), plan: R.plan }; };

// Three sample businesses: the rows and their order.
assert.deepEqual(run('?w=25&tips=food&ot=yes&c=no&ret=none'),
  { changed: [], look: [6, 2, 5, 4, 1, 3], must: [16], plan: true }, 'restaurant, 25 staff, no plan');
assert.deepEqual(run('?w=8&tips=no&ot=no&c=yes&ret=noauto&b=hsa&b=fsa'),
  { changed: [9, 10], look: [2, 5, 1, 3], must: [17, 18, 19], plan: false }, 'office of 8 with a 401(k)');
assert.deepEqual(run('?w=250&tips=no&ot=yes&c=yes&ret=auto&b=hsa&b=fsa&b=dcfsa&b=edu&b=commuter'),
  { changed: [9, 10, 11, 12, 13], look: [2, 1, 3], must: [16, 17, 18, 19], plan: true }, 'company of 250, full benefits');

// Edges: the plan section at 10, the 100-employee line, a SEP, "not sure", and a hand-edited link.
assert.equal(run('?w=9').plan, false); assert.equal(run('?w=10').plan, true);
assert.ok(run('?w=100').look.includes(4)); assert.ok(!run('?w=101').look.includes(4));
assert.deepEqual(run('?w=20&ret=sep').must, [19]);
assert.deepEqual(run('?w=20&ret=notsure').must, [18, 19]);
assert.equal(parse(''), null); assert.equal(parse('?w=0'), null); assert.equal(parse('?w=abc'), null);
const odd = parse('?w=12&tips=<b>&ret=zzz&b=evil&k=9');
assert.deepEqual([odd.tips, odd.ret, odd.b, odd.k], ['no', 'none', [], '']);

// State layer: 51 names, known codes only, and what shows for a set of answers.
const st = JSON.parse(readFileSync(new URL('states.json', dir), 'utf8'));
assert.equal(Object.keys(STATES).length, 51);
assert.deepEqual(parse('?w=5&s=TX&s=CA&s=<b>&s=CA&s=zz').s, ['CA', 'TX'], 'known codes, page order, no repeats');
const sr = q => stateResults(st, parse(q));
const ca = sr('?w=25&ret=none&b=hsa&b=dcfsa&s=CA&s=TX');
assert.deepEqual(ca.shown.map(s => s.code), ['CA']); assert.deepEqual(ca.none, ['Texas']);
assert.equal(ca.shown[0].ret.exempt, false); assert.equal(ca.shown[0].tax.lines.length, 2); assert.ok(ca.shown[0].leave);
assert.equal(sr('?w=25&ret=auto&s=CA').shown[0].ret.exempt, true, 'own plan reads as exempt');
assert.equal(sr('?w=25&ret=none&s=CA').shown[0].tax, null, 'no tax line unless the benefit is ticked');
assert.deepEqual(sr('?w=5&s=NV').none, ['Nevada'], 'Nevada starts at 6 employees');
assert.equal(sr('?w=6&s=NV').shown[0].ret.min, 6);
assert.equal(sr('?w=9&s=NJ').shown[0].ret, null); assert.ok(sr('?w=9&s=NJ').shown[0].leave, 'under the threshold, the leave line still shows');
assert.match(st.checked, /^\d{4}-\d{2}-\d{2}$/);
for (const [code, s] of Object.entries(st.states)) {
  assert.ok(STATES[code], `unknown state ${code}`);
  for (const k of Object.keys(s)) assert.ok(['ret', 'leave', 'tax'].includes(k), `${code} has an unknown block ${k}`);
  for (const b of Object.values(s)) assert.ok(b.sources.length && b.sources.every(x => x.label && x.url.startsWith('https://')), `${code} needs a source`);
  if (s.ret) assert.ok(s.ret.program && s.ret.who && s.ret.min >= 1, `${code} retirement fields`);
  if (s.leave) assert.ok(s.leave.program && s.leave.n2026 && s.leave.n2027, `${code} leave fields`);
  if (s.tax) assert.ok(s.tax.hsa || s.tax.dcfsa, `${code} tax line`);
}
assert.equal(daysSince('2026-12-26', new Date('2027-03-27T00:00:00')), 91);

// Every row carries what the page promises.
for (const r of rules.rows) {
  for (const f of ['name', 'changed', 'n2026', 'n2027', 'action']) assert.ok(r[f], `row ${r.id} is missing ${f}`);
  assert.ok(r.sources.length && r.sources.every(s => s.url.startsWith('https://')), `row ${r.id} needs a source`);
  assert.match(r.checked, /^\d{4}-\d{2}-\d{2}$/, `row ${r.id} needs a checked date`);
  if (r.section === 'look') assert.ok(r.fit && r.size && r.effort && (r.fit !== 'may' || r.why), `row ${r.id} ranking fields`);
}
assert.deepEqual(ids(rules.rows), [1, 2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 16, 17, 18, 19], 'the fifteen tier 1 rows');

// Wording rules for everything a visitor can read.
const text = ['index.html', 'rules.json', 'states.json', 'logic.js'].map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n');
for (const bad of [/Pulse/, /\bACA\b/, /IRS-approved/i, /guarantee/i, /\u2014/, /\u2013/])
  assert.ok(!bad.test(text), `page text must not contain ${bad}`);
assert.ok(text.includes('Information for a conversation with your CPA, not advice. Federal rules, plus three state rules for the states you tick.'));
assert.ok(text.includes('Nobody pays to be on this list.'));

console.log('employer-credits: all checks pass');
