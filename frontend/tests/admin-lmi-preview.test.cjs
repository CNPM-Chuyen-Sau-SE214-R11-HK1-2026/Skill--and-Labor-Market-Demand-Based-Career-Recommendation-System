const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function loadTs(relativePath, imports = {}) {
  const source = readFileSync(path.join(__dirname, relativePath), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const exported = {};
  vm.runInNewContext(compiled, {
    exports: exported,
    require: name => {
      if (Object.hasOwn(imports, name)) return imports[name];
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  return exported;
}

const model = loadTs('../src/features/admin/model.ts');
const preview = loadTs('../src/features/admin/lmiPreview.ts', { './model': model });
const { lmiCsvToJson, lmiCsvTemplate } = loadTs('../src/features/admin/lmiCsv.ts');
const validItem = (overrides = {}) => ({
  occupationCode: 'SOC-15-1252', region: 'HCMC', demandScore: 80, snapshotDate: '2026-11-01', ...overrides,
});

test('LMI validator rejects malformed JSON and nonexistent calendar dates', () => {
  assert.throws(() => model.parseLmiBatch('{'), /JSON không hợp lệ/);
  assert.throws(() => model.parseLmiBatch(JSON.stringify([validItem({ snapshotDate: '2026-02-30' })])), /snapshotDate không tồn tại/);
});

test('LMI validator accepts 500 records and rejects 501', () => {
  const batch = Array.from({ length: 500 }, (_, i) => validItem({ snapshotDate: `2026-11-${String((i % 28) + 1).padStart(2, '0')}` }));
  assert.equal(model.parseLmiBatch(JSON.stringify(batch)).items.length, 500);
  assert.throws(() => model.parseLmiBatch(JSON.stringify([...batch, validItem()])), /1 đến 500/);
});

test('changing input invalidates the validated preview and snapshot is immutable', () => {
  const source = JSON.stringify([validItem()]);
  const snapshot = preview.createLmiPreview(source);
  assert.equal(preview.isCurrentLmiPreview(source, snapshot), true);
  assert.equal(preview.isCurrentLmiPreview(`${source} `, snapshot), false);
  assert.equal(Object.isFrozen(snapshot.items), true);
  assert.equal(Object.isFrozen(snapshot.items[0]), true);
});

test('CSV chuyển qua pipeline xem trước, giữ số 0 và bỏ trống số liệu chưa có', () => {
  const source = '\uFEFF' + lmiCsvTemplate + '"SOC-15-1252",HCMC,2026-11-01,80.25,-2.5,0,\r\n';
  const [item] = preview.createLmiPreview(lmiCsvToJson(source)).items;
  assert.equal(item.demandScore, 80.25);
  assert.equal(item.growthRatePct, -2.5);
  assert.equal(item.openJobPostingsCount, 0);
  assert.equal(item.competitiveIndex, undefined);
});

test('CSV lỗi không tạo được lô xem trước', () => {
  assert.throws(() => lmiCsvToJson(lmiCsvTemplate + '"chưa đóng'), /chưa đóng/);
  assert.throws(() => lmiCsvToJson(lmiCsvTemplate + 'SOC-15-1252,HCMC'), /số cột/);
  assert.throws(() => lmiCsvToJson(lmiCsvTemplate + 'SOC-15-1252,HCMC,2026-11-01,=2,,,'),
    /phải là số/);
  assert.throws(() => lmiCsvToJson('occupationCode,region,snapshotDate,region\n'), /Tiêu đề/);
  assert.throws(() => lmiCsvToJson(lmiCsvTemplate + 'SOC-15-1252,HCMC,2026-11-01,80,,,\n'.repeat(501)),
    /500 bản ghi/);
});

test('LMI import presents one four-step flow and closes obsolete confirmation when leaving import', () => {
  const { readFileSync } = require('node:fs');
  const { join } = require('node:path');
  const page = readFileSync(join(__dirname, '../src/features/admin/LmiPage.tsx'), 'utf8');
  assert.equal((page.match(/className={styles\.importSteps}/g) ?? []).length, 1);
  assert.match(page, /LmiImport active={importing}/);
  assert.match(page, /if \(!active && !busy\) setConfirmOpen\(false\)/);
});

test('Vietnamese region aliases normalize identically for JSON and CSV without changing custom/sample codes', () => {
  for (const [name, code] of [['\u0110\u00e0 N\u1eb5ng','DANANG'], ['H\u00e0 N\u1ed9i','HANOI'], ['TP. H\u1ed3 Ch\u00ed Minh','HCMC'], ['To\u00e0n qu\u1ed1c','NATIONAL'], ['Custom Region','CUSTOM REGION'], ['TECHJOBS_DANANG','TECHJOBS_DANANG']]) {
    assert.equal(preview.createLmiPreview(JSON.stringify([validItem({region:name})])).items[0].region, code);
    const csv = lmiCsvTemplate + `SOC-15-1252,${name},2026-11-01,80.25,-2.5,0,\n`;
    assert.equal(preview.createLmiPreview(lmiCsvToJson(csv)).items[0].region, code);
  }
});
