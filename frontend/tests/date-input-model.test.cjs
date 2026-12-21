// Regression tests for manual typing in the shared DateInput (RC-01 on PR #52).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function loadTsModule(relativePath) {
  const source = readFileSync(path.join(__dirname, '..', relativePath), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const moduleObj = { exports: {} };
  vm.runInNewContext(compiled, { module: moduleObj, exports: moduleObj.exports, Date, Number, String });
  return moduleObj.exports;
}

const model = loadTsModule('src/components/common/dateInputModel.ts');
const MIN = '2026-01-01';
const MAX = '2026-12-31';
const typing = { min: MIN, max: MAX, onBlur: false };
const blur = { min: MIN, max: MAX, onBlur: true };

test('masks typed text to dd/mm/yyyy digits only', () => {
  assert.equal(model.maskDate('1'), '1');
  assert.equal(model.maskDate('1205'), '12/05');
  assert.equal(model.maskDate('12a05b2026'), '12/05/2026');
  assert.equal(model.maskDate('120520269999'), '12/05/2026');
  assert.equal(model.maskDate('12/05/20'), '12/05/20');
  assert.equal(model.maskDate(''), '');
});

test('only judges complete or empty input while typing', () => {
  assert.equal(model.readyToCommit(''), true);
  assert.equal(model.readyToCommit('12/05/2026'), true);
  assert.equal(model.readyToCommit('12/05/202'), false);
  assert.equal(model.readyToCommit('12'), false);
});

test('parses real dates and rejects days that do not exist', () => {
  assert.equal(model.toIso('12/05/2026'), '2026-05-12');
  assert.equal(model.toIso('29/02/2024'), '2024-02-29');
  assert.equal(model.toIso('29/02/2026'), null);
  assert.equal(model.toIso('31/04/2026'), null);
  assert.equal(model.toIso('00/05/2026'), null);
  assert.equal(model.toIso('12/13/2026'), null);
  assert.equal(model.toIso('12/05/26'), null);
  assert.equal(model.toDisplay('2026-05-12'), '12/05/2026');
  assert.equal(model.toDisplay(''), '');
});

test('a complete valid date inside the range updates the value', () => {
  assert.deepEqual({ ...model.commitDateText('12/05/2026', '', typing) },
    { text: '12/05/2026', error: '', change: '2026-05-12' });
  assert.deepEqual({ ...model.commitDateText('12/05/2026', '2026-05-12', blur) },
    { text: '12/05/2026', error: '', change: null });
});

test('min and max are inclusive', () => {
  assert.equal(model.commitDateText('01/01/2026', '', typing).change, MIN);
  assert.equal(model.commitDateText('31/12/2026', '', typing).change, MAX);
});

test('out-of-range dates never reach the value', () => {
  const early = model.commitDateText('31/12/2025', '2026-03-01', typing);
  assert.equal(early.change, null);
  assert.match(early.error, /01\/01\/2026/);
  const late = model.commitDateText('01/01/2027', '2026-03-01', typing);
  assert.equal(late.change, null);
  assert.match(late.error, /31\/12\/2026/);
});

test('while typing, a bad complete entry keeps its text so it can be corrected', () => {
  const result = model.commitDateText('31/02/2026', '2026-03-01', typing);
  assert.deepEqual({ ...result }, { text: '31/02/2026', error: model.FORMAT_ERROR, change: null });
});

test('on blur, a partial entry is reverted so the field shows the value in use', () => {
  const result = model.commitDateText('12/05/20', '2026-03-01', blur);
  assert.equal(result.text, '01/03/2026');
  assert.equal(result.change, null);
  assert.match(result.error, /Đã giữ ngày 01\/03\/2026/);
});

test('on blur, an impossible or out-of-range date is reverted to the value in use', () => {
  for (const text of ['30/02/2026', '15/06/2030']) {
    const result = model.commitDateText(text, '2026-03-01', blur);
    assert.equal(result.text, '01/03/2026', text);
    assert.equal(result.change, null, text);
    assert.notEqual(result.error, '', text);
  }
});

test('on blur with no previous value, a bad entry leaves the field empty', () => {
  const result = model.commitDateText('99/99/9999', '', blur);
  assert.equal(result.text, '');
  assert.equal(result.change, null);
  assert.match(result.error, /Đã để trống/);
});

test('clearing the text clears the value, and clearing an empty field changes nothing', () => {
  assert.deepEqual({ ...model.commitDateText('', '2026-03-01', blur) }, { text: '', error: '', change: '' });
  assert.deepEqual({ ...model.commitDateText('   ', '', typing) }, { text: '', error: '', change: null });
});

test('without bounds any real date is accepted', () => {
  assert.equal(model.commitDateText('01/01/1990', '', { onBlur: true }).change, '1990-01-01');
});

test('DateInput uses the shared model for typing and blur', () => {
  const source = readFileSync(path.join(__dirname, '..', 'src/components/common/DateInput.tsx'), 'utf8');
  assert.match(source, /from '\.\/dateInputModel'/);
  assert.match(source, /onBlur=\{\(\) => commit\(text, true\)\}/);
  assert.match(source, /commit\(masked, false\)/);
});
