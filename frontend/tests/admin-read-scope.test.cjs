const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');
const { runInNewContext } = require('node:vm');

const source = readFileSync(join(__dirname, '../src/features/admin/adminReadScope.ts'), 'utf8');
const adminHome = readFileSync(join(__dirname, '../src/features/admin/AdminHome.tsx'), 'utf8');
const userPage = readFileSync(join(__dirname, '../src/features/admin/UsersPage.tsx'), 'utf8');
const taxonomyPage = readFileSync(join(__dirname, '../src/features/admin/TaxonomyPage.tsx'), 'utf8');
const activityObserver = readFileSync(join(__dirname, '../src/features/admin/activityObserver.tsx'), 'utf8');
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

test('Dashboard xử lý tab ẩn khi tắt refresh định kỳ; đóng dialog không nằm trong khóa tải bảng', () => {
    assert.match(adminHome, /document\.addEventListener\('visibilitychange', refresh\)/);
    assert.match(adminHome, /document\.visibilityState !== 'visible'/);
    assert.match(adminHome, /refreshSeconds \? window\.setInterval/);
    const userEffectDeps = userPage.match(/\}, \[email, role, active, page, version\]\);/);
    const taxonomyEffectDeps = taxonomyPage.match(/\}, \[key, kind, query, page\]\);/);
    assert.ok(userEffectDeps);
    assert.ok(taxonomyEffectDeps);
});

test('Đổi người dùng đặt lại throttle heartbeat cho phiên mới cùng tab', () => {
    assert.match(activityObserver, /useEffect\(\(\) => \{\s*lastSent\.current = 0;/);
    assert.match(activityObserver, /\[isAuthenticated, user\?\.id\]/);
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
