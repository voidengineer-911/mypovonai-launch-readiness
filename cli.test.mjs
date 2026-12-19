import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import test from 'node:test';
const base = fileURLToPath(new URL('.', import.meta.url));
const run = (...a) => spawnSync(process.execPath,['cli.mjs',...a],{cwd:base,encoding:'utf8'});
test('journey, full HTML report, and release compare work end to end',()=>{
 const local = mkdtempSync(join(tmpdir(),'launch-check-'));
 try {
  const before = run('journey','fixtures/journey-before.json'), after = run('journey','fixtures/journey-after.json');
  assert.equal(before.status,0,before.stderr);assert.equal(after.status,0,after.stderr);
  const a=join(local,'a.json'), b=join(local,'b.json');
  writeFileSync(a,before.stdout);writeFileSync(b,after.stdout);
  const report=run('report',a);assert.equal(report.status,0,report.stderr);assert.match(report.stdout,/Launch readiness/);assert.match(report.stdout,/Not checked/);
  const ar=run('report',a,'--locale','ar');assert.equal(ar.status,0,ar.stderr);assert.match(ar.stdout,/dir="rtl"/);
  const cmp=run('compare',a,b);assert.equal(cmp.status,0,cmp.stderr);
  const j=JSON.parse(cmp.stdout);assert.equal(j.totals.fixed,5);assert.equal(j.totals.newly_verified,1);
 } finally { rmSync(local,{recursive:true,force:true}); }
});
test('does not accept a remote report or missing local inputs',()=>{
 assert.equal(run('report','https://example.com/report.json').status,1);
 assert.equal(run('journey','fixtures/missing.json').status,1);
 assert.equal(run('--help').status,0);
});
