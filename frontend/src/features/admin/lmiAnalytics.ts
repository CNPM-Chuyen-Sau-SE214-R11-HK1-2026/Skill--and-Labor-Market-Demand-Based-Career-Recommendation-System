import type { OccupationMarketPoint } from '../occupations/types/occupation.types';

export const metricLabels = {
    demandScore: 'Điểm nhu cầu (/100)',
    openJobPostingsCount: 'Số tin tuyển dụng (tin)',
    growthRatePct: 'Tăng trưởng (%)',
    competitiveIndex: 'Chỉ số cạnh tranh',
};
export type HistoryMetric = keyof typeof metricLabels;
export const metricKeys = Object.keys(metricLabels) as HistoryMetric[];
export const day = 86_400_000;
export const timestamp = (date: string) => Date.parse(date + 'T00:00:00Z');
export const iso = (time: number) => new Date(time).toISOString().slice(0, 10);
export const number = (value: number) => value.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
export const format = (value: number | null, metric: HistoryMetric) =>
    value === null ? 'Chưa có' : number(value) + (metric === 'growthRatePct' ? '%' : '');
export const dateLabel = (date: string) => formatMonthDay(timestamp(date));
const formatMonthDay = (time: number) => { const d = new Date(time); return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`; };
export type Range = { start: number; end: number };

export const vietnamTimeZone = 'Asia/Ho_Chi_Minh';
const vietnamCalendar = new Intl.DateTimeFormat('en-CA', {
    timeZone: vietnamTimeZone, year: 'numeric', month: '2-digit', day: '2-digit',
});
export function vietnamDate(value: Date) {
    const parts = Object.fromEntries(vietnamCalendar.formatToParts(value).map(part => [part.type, part.value]));
    return parts.year + '-' + parts.month + '-' + parts.day;
}

export function historyMonthRange(months: number, now: Date): Range {
    const end = timestamp(vietnamDate(now));
    const today = new Date(end);
    return { start: Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - months + 1, 1), end };
}
export function preceding(range: Range): Range {
    const length = range.end - range.start + day;
    return { start: range.start - length, end: range.start - day };
}
export function filterHistory(points: OccupationMarketPoint[], region: string, range: Range) {
    return points.filter(point => point.region.toUpperCase() === region.toUpperCase()
        && timestamp(point.snapshotDate) >= range.start && timestamp(point.snapshotDate) <= range.end)
        .sort((a, b) => a.snapshotDate.localeCompare(b.snapshotDate));
}
export function summarize(points: OccupationMarketPoint[], metric: HistoryMetric) {
    const valid = points.filter(point => point[metric] !== null);
    const latest = valid[valid.length - 1];
    const previous = valid[valid.length - 2];
    const value = latest?.[metric] ?? null;
    const baseline = previous?.[metric] ?? null;
    const delta = value !== null && baseline !== null ? value - baseline : null;
    return { value, date: latest?.snapshotDate, delta, count: valid.length,
        percent: delta !== null && baseline ? delta / baseline * 100 : null,
        average: valid.length ? valid.reduce((sum, point) => sum + point[metric]!, 0) / valid.length : null };
}
const month = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
export function monthlyCoverage(points: OccupationMarketPoint[], range: Range) {
    return { observed: new Set(points.filter(point => point.demandScore !== null).map(point => month(point.snapshotDate))).size,
        months: month(iso(range.end)) - month(iso(range.start)) + 1 };
}
export function monthTicks(range: Range, limit: number) {
    const start = new Date(range.start);
    const first = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1);
    const span = month(iso(range.end)) - month(iso(first)) + 1;
    const step = Math.max(1, Math.ceil(span / limit));
    const ticks: number[] = [];
    for (let i = 0; i < span; i += step) {
        const tick = Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1);
        if (tick >= range.start && tick <= range.end) ticks.push(tick);
    }
    return ticks.length ? ticks : [range.start];
}
export function contiguous(previous: OccupationMarketPoint | undefined, point: OccupationMarketPoint, metric: HistoryMetric) {
    return previous?.[metric] != null && point[metric] != null && month(point.snapshotDate) - month(previous.snapshotDate) <= 1;
}
export function csvCell(value: string | number | null) {
    if (value === null) return '';
    if (typeof value === 'number') return String(value);
    const safe = /^[\t\r\n]|^\s*[=+@-]/u.test(value) ? "'" + value : value;
    return '"' + safe.replace(/"/g, '""') + '"';
}
