const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');
const { runInNewContext } = require('node:vm');

const exportsUnderTest = {};
const source = readFileSync(join(__dirname, '../src/features/admin/lmiAnalytics.ts'), 'utf8');
runInNewContext(ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, { exports: exportsUnderTest });
const { summarize, filterHistory, monthlyCoverage, monthTicks, preceding, timestamp, iso, csvCell, contiguous, vietnamDate, historyMonthRange } = exportsUnderTest;
const fixture = [
    ['2026-01-01', 95, 890], ['2026-08-01', 93.5, 828],
    ['2026-09-01', 95, 890], ['2026-10-01', 96.5, 952],
].map(([snapshotDate, demandScore, openJobPostingsCount]) =>
    ({ snapshotDate, demandScore, openJobPostingsCount, region: 'HANOI', growthRatePct: null, competitiveIndex: null }));
const range = { start: timestamp('2026-01-01'), end: timestamp('2026-10-31') };

test('Tính KPI, ngày quan sát và độ phủ từ bốn bản ghi', () => {
    const demand = summarize(fixture, 'demandScore');
    const jobs = summarize(fixture, 'openJobPostingsCount');
    assert.equal(demand.value, 96.5);
    assert.equal(demand.delta, 1.5);
    assert.equal(demand.average, 95);
    assert.equal(demand.date, '2026-10-01');
    assert.equal(jobs.value, 952);
    assert.equal(jobs.delta, 62);
    assert.equal(jobs.percent.toFixed(2), '6.97');
    assert.equal(monthlyCoverage(fixture, range).observed, 4);
    assert.equal(monthlyCoverage(fixture, range).months, 10);
});

test('Lọc đúng vùng và ngày, giữ số âm, số không và khoảng trống', () => {
    const points = fixture.map((point, index) => ({ ...point, growthRatePct: [0, null, -3, 0][index] }));
    assert.equal(filterHistory(points, 'NATIONAL', range).length, 0);
    assert.equal(filterHistory(points, 'HANOI', { ...range, start: timestamp('2026-09-01') }).length, 2);
    assert.equal(summarize(points, 'growthRatePct').value, 0);
    assert.equal(summarize(points, 'growthRatePct').count, 3);
    assert.equal(summarize(points.slice(0, 3), 'growthRatePct').percent, null);
    assert.equal(contiguous(points[0], points[1], 'demandScore'), false);
    assert.equal(contiguous(points[1], points[2], 'growthRatePct'), false);
    assert.equal(contiguous(points[2], points[3], 'growthRatePct'), true);
});

test('Sinh mốc tháng ở khoảng không có quan sát và căn hai kỳ theo ngày', () => {
    const ticks = monthTicks(range, 5).map(iso);
    assert.equal(ticks.includes('2026-03-01'), true);
    const prior = preceding(range);
    assert.equal(prior.end - prior.start, range.end - range.start);
    assert.equal(iso(prior.end), '2025-12-31');
});

test('CSV giữ số âm và vô hiệu hóa công thức trong ô văn bản', () => {
    assert.equal(csvCell(-3), '-3');
    assert.equal(csvCell(null), '');
    assert.equal(csvCell('a,"b"'), '"a,""b"""');
    assert.equal(csvCell(' =1+2'), '"\' =1+2"');
});

test('Ngày Việt Nam đổi lúc 00:00, không đổi lần nữa lúc 07:00 UTC+7', () => {
    for (const [instant, expected] of [
        ['2026-12-31T16:59:59Z', '2026-12-31'],
        ['2026-12-31T17:00:00Z', '2027-01-01'],
        ['2027-01-01T00:00:00Z', '2027-01-01'],
        ['2028-02-29T16:59:59Z', '2028-02-29'],
        ['2028-02-29T17:00:00Z', '2028-03-01'],
        ['2028-03-01T00:00:00Z', '2028-03-01'],
    ]) assert.equal(vietnamDate(new Date(instant)), expected);
});

test('Các kỳ tháng dùng chung biên ngày Việt Nam cho chuỗi hiện tại, kỳ trước và bảng', () => {
    const records = ['2026-12-31', '2027-01-01', '2027-01-02']
        .map(snapshotDate => ({ snapshotDate, region: 'HANOI' }));
    for (const [months, start] of [[3, '2026-11-01'], [6, '2026-08-01'], [12, '2026-02-01'], [24, '2025-02-01']]) {
        const range = historyMonthRange(months, new Date('2026-12-31T17:00:00Z'));
        assert.equal(iso(range.start), start);
        assert.equal(iso(range.end), '2027-01-01');
        const prior = preceding(range);
        assert.equal(prior.end + 86400000, range.start);
        assert.equal(prior.end - prior.start, range.end - range.start);
        assert.deepEqual(Array.from(filterHistory(records, 'HANOI', range), row => row.snapshotDate),
            ['2026-12-31', '2027-01-01']);
    }
});
