const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const source = fs.readFileSync(require('node:path').join(__dirname, '../src/features/admin/dataSyncReadiness.ts'), 'utf8');
const exportsForTest = {};
vm.runInNewContext(ts.transpileModule(source, {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText, {exports:exportsForTest});
const { syncDisabledReason, schedulerReadiness, describeSyncCron } = exportsForTest;
const state = {enabled:true,busy:false,cron:'0 0 3 * * *',nextRun:'2026-12-22T00:00:00Z',schedule:{enabled:true,expression:'0 0 3 * * *'},providers:[{enabled:true}]};
test('global disabled, disabled providers and busy explain blocked sync', () => {
  assert.ok(syncDisabledReason({...state, enabled:false}, {enabled:true}, false));
  assert.ok(syncDisabledReason(state, {enabled:false}, false));
  assert.ok(syncDisabledReason({...state,busy:true}, {enabled:true}, false));
  assert.ok(syncDisabledReason(state, {enabled:true}, true));
  assert.equal(syncDisabledReason(state, {enabled:true}, false), '');
});
test('saved enabled schedule is distinguished from effective readiness', () => {
  assert.notEqual(schedulerReadiness({...state,enabled:false}), schedulerReadiness(state));
  assert.notEqual(schedulerReadiness({...state,providers:[{enabled:false}]}), schedulerReadiness(state));
  assert.notEqual(schedulerReadiness({...state,schedule:{...state.schedule,enabled:false}}), schedulerReadiness(state));
  assert.notEqual(schedulerReadiness({...state,nextRun:null}), schedulerReadiness(state));
});
test('common cron descriptions and unknown cron preserve inputs', () => {
  for (const cron of ['0 0 3 * * *','0 0 * * * *','0 */15 * * * *','0 0 3 * * MON','-']) {
    assert.ok(describeSyncCron(cron));
    assert.notEqual(describeSyncCron(cron), describeSyncCron('invalid'));
  }
  assert.equal(describeSyncCron('0 99 30 * * *'), describeSyncCron('invalid'));
});
