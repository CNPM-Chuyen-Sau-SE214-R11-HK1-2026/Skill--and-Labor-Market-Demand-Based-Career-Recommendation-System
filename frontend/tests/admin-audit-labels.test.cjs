const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');

const exportsUnderTest = {};
runInNewContext(ts.transpileModule(readFileSync(join(__dirname, '../src/features/admin/auditLabels.ts'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, { exports: exportsUnderTest });
const { auditDateBounds, auditSummary, auditActions, actionLabel, auditTargets, targetLabel } = exportsUnderTest;

test('Khoảng ngày địa phương dùng đầu ngày bao gồm và đầu ngày sau loại trừ', () => {
    const original = process.env.TZ;
    try {
        process.env.TZ = 'Asia/Ho_Chi_Minh';
        const bounds = auditDateBounds('2026-12-18', '2026-12-18');
        assert.equal(bounds.from, '2026-12-17T17:00:00.000Z');
        assert.equal(bounds.to, '2026-12-18T17:00:00.000Z');
        assert.equal(auditDateBounds('', '2026-12-31').to, '2026-12-31T17:00:00.000Z');
        assert.equal(auditDateBounds('2026-12-31', '').to, undefined);
    } finally {
        if (original === undefined) delete process.env.TZ;
        else process.env.TZ = original;
    }
});

test('Bước qua ngày đổi giờ vẫn chọn đúng nửa đêm kế tiếp', () => {
    const original = process.env.TZ;
    try {
        process.env.TZ = 'America/New_York';
        const bounds = auditDateBounds('2026-03-08', '2026-03-08');
        assert.equal(bounds.from, '2026-03-08T05:00:00.000Z');
        assert.equal(bounds.to, '2026-03-09T04:00:00.000Z');
    } finally {
        if (original === undefined) delete process.env.TZ;
        else process.env.TZ = original;
    }
});

test('Khoảng đảo và ngày không đọc được không tạo truy vấn', () => {
    assert.match(auditDateBounds('2026-12-19', '2026-12-18').error, /Từ ngày/);
    assert.match(auditDateBounds('invalid', '').error, /không hợp lệ/);
});

test('Chỉ bản hiển thị mô tả vai trò và trạng thái được Việt hóa', () => {
    const summary = 'Vai trò: ROLE_CANDIDATE → ROLE_ADMIN';
    assert.equal(auditSummary('USER_ROLE_CHANGED', summary), 'Vai trò: Ứng viên → Quản trị viên');
    assert.equal(auditSummary('OTHER', summary), summary);
    assert.equal(auditSummary('OCCUPATION_SKILL_ASSIGNED', 'Trọng số 0.5; bắt buộc false'), 'Trọng số 0.5; tùy chọn');
    assert.equal(auditSummary('USER_STATUS_CHANGED', 'true → false'), 'Được phép truy cập → Đã khóa');
});

test('Nhãn trước/sau được dịch mà không làm thay đổi email trong audit', () => {
    assert.equal(auditSummary('USER_STATUS_CHANGED', 'true@example.test · Trạng thái truy cập: true → false'),
        'true@example.test · Trạng thái truy cập: Được phép truy cập → Đã khóa');
    assert.equal(auditSummary('USER_ROLE_CHANGED', 'ROLE_ADMIN@example.test · Vai trò: ROLE_CANDIDATE → ROLE_ADMIN'),
        'ROLE_ADMIN@example.test · Vai trò: Ứng viên → Quản trị viên');
});

test('Nhật ký kiểm duyệt doanh nghiệp và tin tuyển dụng có đủ nhãn và tùy chọn lọc', () => {
    for (const [kind, label] of [['COMPANY', 'doanh nghiệp'], ['JOB', 'tin tuyển dụng']]) {
        for (const [decision, caption] of [
            ['APPROVE', 'Duyệt'], ['REQUEST_CHANGES', 'Yêu cầu chỉnh sửa'], ['REJECT', 'Từ chối'], ['HIDE', 'Ẩn'],
        ]) {
            const action = 'MODERATION_' + kind + '_' + decision;
            assert.ok(auditActions.includes(action));
            assert.equal(actionLabel(action), caption + ' ' + label);
        }
    }
    assert.equal(targetLabel('COMPANY'), 'Doanh nghiệp');
    assert.equal(targetLabel('JOB_POSTING'), 'Tin tuyển dụng');
    assert.ok(auditTargets.includes('COMPANY') && auditTargets.includes('JOB_POSTING'));
    assert.equal(actionLabel('FUTURE_ACTION'), 'Thao tác khác');
    assert.equal(targetLabel('FUTURE_TARGET'), 'Đối tượng khác');
});
