const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');

function loadModule(file) {
    const exports = {};
    const source = readFileSync(join(__dirname, '../src/features/admin', file), 'utf8');
    runInNewContext(ts.transpileModule(source, {
        compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText, { exports });
    return exports;
}

const { parseAdminPreferences } = loadModule('adminPreferences.ts');
const { mutationFeedback } = loadModule('mutationFeedback.ts');

test('Giữ lựa chọn tắt tự làm mới và mật độ gọn khi đọc lại tùy chọn', () => {
    const saved = parseAdminPreferences('{"refreshSeconds":0,"density":"compact","collapsed":true,"sidebarWidth":302,"reducedMotion":true}');
    assert.equal(saved.refreshSeconds, 0);
    assert.equal(saved.density, 'compact');
    assert.equal(saved.collapsed, true);
    assert.equal(saved.sidebarWidth, 302);
    assert.equal(saved.reducedMotion, true);
});

test('Tùy chọn cũ hoặc hỏng không gây lỗi và không áp dụng giá trị ngoài phạm vi', () => {
    const saved = parseAdminPreferences('{"refreshSeconds":1,"sidebarWidth":900,"collapsed":"true","density":"unknown"}');
    assert.equal(saved.refreshSeconds, 30);
    assert.equal(saved.sidebarWidth, 320);
    assert.equal(saved.collapsed, false);
    assert.equal(saved.density, 'comfortable');
    assert.equal(parseAdminPreferences('{').sidebarWidth, 236);
});

test('Lỗi ghi không có phản hồi hoặc lỗi máy chủ yêu cầu kiểm tra dữ liệu trước khi gửi lại', () => {
    const operation = 'xóa kỹ năng “Phân tích” (SK-10)';
    for (const error of [new Error('Network Error'), { response: { status: 408 } }, { response: { status: 502 } }]) {
        const message = mutationFeedback(operation, error, 'Mất phản hồi.');
        assert.match(message, /Chưa xác nhận kết quả xóa kỹ năng/);
        assert.match(message, /SK-10.*kiểm tra dữ liệu hiện tại trước khi gửi lại/);
    }
    assert.equal(mutationFeedback(operation, { response: { status: 403 } }, 'Không có quyền.'),
        'Không thể xóa kỹ năng “Phân tích” (SK-10). Không có quyền.');
});
