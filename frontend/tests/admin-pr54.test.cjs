const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function load(file) {
  const source = fs.readFileSync(path.join(__dirname, '../src/features/admin', file), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020,
  } }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, crypto: undefined });
  return exports;
}
const { createImportOperationKey } = load('lmiOperationKey.ts');
const { marketNumber } = load('marketLabels.ts');

test('LMI nullable count keeps missing distinct from explicit zero', () => {
  assert.equal(marketNumber(null), 'Chưa có');
  assert.equal(marketNumber(0), '0');
  assert.notEqual(marketNumber(null), marketNumber(0));
});
test('operation key uses native secure UUID when available', () => {
  const expected = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
  assert.equal(createImportOperationKey({ randomUUID: () => expected }), expected);
});
test('secure getRandomValues fallback creates UUID v4 and requests 16 bytes', () => {
  let calls = 0;
  const source = { getRandomValues: bytes => {
    assert.equal(bytes.length, 16);
    calls += 1;
    for (let i = 0; i < bytes.length; i++) bytes[i] = i + calls;
    return bytes;
  } };
  const first = createImportOperationKey(source);
  const second = createImportOperationKey(source);
  assert.match(first, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.notEqual(first, second);
  assert.equal(calls, 2);
});
test('no secure randomness blocks operation with a clear error', () => {
  assert.throws(() => createImportOperationKey({}), /ngẫu nhiên an toàn/);
  assert.throws(() => createImportOperationKey(), /ngẫu nhiên an toàn/);
});
