const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');
const { runInNewContext } = require('node:vm');

const source = readFileSync(join(__dirname, '../src/features/admin/adminReadScope.ts'), 'utf8');
const exportsUnderTest = {};
runInNewContext(ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, { exports: exportsUnderTest });
const { taxonomyRequestKey, currentResult, deleteCatalogItem, canLoadRegionalHistory } = exportsUnderTest;

test('Đổi tab nhanh không hiển thị kết quả đến muộn của nghề có ID trùng kỹ năng', () => {
    const before = taxonomyRequestKey('occupation', '', 0, 0, 'a');
    const after = taxonomyRequestKey('skill', '', 0, 0, 'b');
    const late = { key: before, rows: [{ id: 17 }] };
    assert.equal(currentResult(late, after), undefined);
    assert.equal(currentResult(late, taxonomyRequestKey('occupation', '', 0, 0, 'c')), undefined);
    const current = { key: after, rows: [{ id: 17 }] };
    assert.equal(currentResult(current, after), current);
});

test('Xóa theo loại đã chụp khi nghề và kỹ năng có cùng ID', async () => {
    const calls = [];
    const api = {
        deleteSkill: async id => calls.push(['skill', id]),
        deleteOccupation: async id => calls.push(['occupation', id]),
    };
    await deleteCatalogItem(api, 'skill', 17);
    await deleteCatalogItem(api, 'occupation', 17);
    assert.deepEqual(calls, [['skill', 17], ['occupation', 17]]);
});

test('Chỉ tải lịch sử khi danh sách vùng đúng nghề và có vùng đang chọn', () => {
    assert.equal(canLoadRegionalHistory('1', 'NATIONAL'), false);
    assert.equal(canLoadRegionalHistory('1', '', { id: '1', values: [] }), false);
    assert.equal(canLoadRegionalHistory('1', 'NATIONAL', { id: '2', values: ['NATIONAL'] }), false);
    assert.equal(canLoadRegionalHistory('1', 'HCMC', { id: '1', values: ['NATIONAL'] }), false);
    assert.equal(canLoadRegionalHistory('1', 'NATIONAL', { id: '1', values: ['NATIONAL'] }), true);
});
