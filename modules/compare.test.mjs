import test from 'node:test';
import assert from 'node:assert/strict';
import { compareReleases } from './compare.mjs';
const chk = (id, status, severity) => ({ id, title: id, status, severity });
const doc = (checks, score = 60, target = 'Demo') => ({ schemaVersion: 1, target, score, checks });
test('fixed, regression, worse, improved, and remaining failures are distinct', () => {
  const before = doc([chk('fix','fail'), chk('reg','pass'), chk('worse','fail','low'), chk('better','fail','high'), chk('same','fail','medium')]);
  const after = doc([chk('fix','pass'), chk('reg','fail'), chk('worse','fail','high'), chk('better','fail','medium'), chk('same','fail','medium')], 80);
  const c = compareReleases(before, after);
  assert.deepEqual(c.changes.map(x=>[x.id,x.change]), [['better','improved'],['fix','fixed'],['reg','regression'],['same','still_fails'],['worse','worse']]);
  assert.equal(c.score.delta,20);
});
test('missing and unchecked never count as fixed; score delta withheld', () => {
  const c = compareReleases(doc([chk('removed','fail'),chk('missing','fail'),chk('new','not_checked')]),
    doc([chk('missing','not_checked'),chk('new','fail'),chk('fresh','pass')],85));
  assert.deepEqual(c.changes.map(x=>x.change), ['newly_verified','not_checked_now','newly_detected','no_longer_listed']);
  assert.equal(c.totals.fixed,0); assert.equal(c.score.comparableCoverage,false);assert.equal(c.score.delta,null);
});
test('rejects duplicate IDs, differing targets, malformed schema and invalid score', () => {
  assert.throws(()=>compareReleases(doc([chk('a','pass'),chk('a','fail')]),doc([])),/duplicate/);
  assert.throws(()=>compareReleases(doc([],60,'A'),doc([],70,'B')),/same target/);
  assert.throws(()=>compareReleases({},doc([])),/schemaVersion/);
  assert.throws(()=>compareReleases(doc([],101),doc([])),/between/);
});
