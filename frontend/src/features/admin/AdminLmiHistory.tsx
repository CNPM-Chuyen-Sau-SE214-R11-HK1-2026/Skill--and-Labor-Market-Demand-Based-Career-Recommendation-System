import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { formatMonthVi } from '../../utils/formatters';
import { Select } from '../../components/common/Select';
import { getOccupationLmiHistory } from '../occupations/services/occupationService';
import type { OccupationMarketPoint } from '../occupations/types/occupation.types';
import { marketEvidenceLabel } from '../../types/marketEvidence';
import { AuditTime } from './AuditPresentation';
import { AdminCombobox } from './AdminCombobox';
import { adminApi, adminError } from './adminApi';
import { regionLabel } from './marketLabels';
import { contiguous, csvCell, dateLabel, day, filterHistory, format, iso, metricKeys,
    metricLabels, monthlyCoverage, monthTicks, number, preceding, summarize, timestamp } from './lmiAnalytics';
import type { HistoryMetric, Range } from './lmiAnalytics';
import styles from './Admin.module.css';

type Series = { label: string; tableLabel?: string; region: string; points: OccupationMarketPoint[]; shift?: number; tone?: number };
type Mode = 'single' | 'occupation' | 'region' | 'period';
const colors = ['var(--color-primary)', 'var(--color-warning)', 'var(--color-success)'];
const signed = (value: number) => (value > 0 ? '+' : '') + number(value);
const seriesLabel = (item: Series) => item.label === regionLabel(item.region)
    ? item.label : `${item.label} · ${regionLabel(item.region)}`;

function Chart({ series, range, metric, bars }: {
    series: Series[]; range: Range; metric: HistoryMetric; bars: boolean;
}) {
    const [active, setActive] = useState('');
    const [width, setWidth] = useState(0);
    const [host, setHost] = useState<HTMLDivElement | null>(null);
    useEffect(() => {
        if (!host) return;
        const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        observer.observe(host);
        return () => observer.disconnect();
    }, [host]);
    const chartWidth = Math.max(width, 240);
    const left = 58, right = chartWidth - 30, top = 22, bottom = 208;
    const x = (time: number) => range.start === range.end ? (left + right) / 2
        : left + (right - left) * (time - range.start) / (range.end - range.start);
    const marks = series.flatMap((item, index) => item.points.flatMap((point, i) => {
        const value = point[metric];
        return value === null ? [] : [{ item, index, point, value, i, key: index + ':' + point.snapshotDate,
            x: x(timestamp(point.snapshotDate) + (item.shift ?? 0)) }];
    }));
    const high = marks.reduce((max, mark) => Math.max(max, mark.value), 0);
    const low = marks.reduce((min, mark) => Math.min(min, mark.value), 0);
    const max = metric === 'demandScore' ? 100 : high || (low === 0 ? 1 : 0);
    const y = (value: number) => top + (max - value) / (max - low) * (bottom - top);
    const describe = (mark: typeof marks[number]) => {
        const previous = mark.item.points.slice(0, mark.i).reverse().find(point => point[metric] !== null);
        return [seriesLabel(mark.item), dateLabel(mark.point.snapshotDate),
            metricLabels[metric] + ' · ' + format(mark.value, metric), marketEvidenceLabel(mark.point.marketEvidence),
            previous ? 'Chênh lệch so với ' + dateLabel(previous.snapshotDate) + ' · ' + signed(mark.value - previous[metric]!) : ''].filter(Boolean).join(' · ');
    };
    const selected = marks.find(mark => mark.key === active);
    const dates = [...new Set(marks.map(mark => mark.x))].sort((a, b) => a - b);
    const spacing = dates.reduce((min, value, i) => i ? Math.min(min, value - dates[i - 1]) : min, 36);
    const barWidth = Math.min(14, spacing * .8 / series.length);
    return <div ref={setHost} className={styles.historyChart}>
        {!marks.length ? <p>Chưa có giá trị cho chỉ số trong khoảng đã chọn.</p> : <>
            <svg viewBox={`0 0 ${chartWidth} 250`} aria-label={metricLabels[metric]} role="group">
                {[low, low + (max - low) / 4, (low + max) / 2, max - (max - low) / 4, max].map(tick =>
                    <g key={tick}><line x1={left} x2={right} y1={y(tick)} y2={y(tick)} className={styles.gridLine} />
                        <text x={left - 7} y={y(tick) + 4} textAnchor="end" className={styles.axisLabel}>{number(tick)}</text></g>)}
                {monthTicks(range, Math.max(2, Math.floor((right - left) / 69))).map(tick =>
                    <text key={tick} x={x(tick)} y="235" textAnchor="middle" className={styles.axisLabel}>
                        {formatMonthVi(tick)}
                    </text>)}
                {low < 0 && max > 0 && <line x1={left} x2={right} y1={y(0)} y2={y(0)} style={{ stroke: 'var(--color-text-muted)' }} />}
                {!bars && series.map(item => <path key={item.label} fill="none" style={{ stroke: colors[item.tone ?? 0] }}
                    strokeWidth="2" strokeDasharray={['', '7 4', '2 4'][item.tone ?? 0]} d={item.points.map((point, i) =>
                        point[metric] === null ? '' : `${contiguous(item.points[i - 1], point, metric) ? 'L' : 'M'} ${x(timestamp(point.snapshotDate) + (item.shift ?? 0))} ${y(point[metric]!)}`).join(' ')} />)}
                {selected && <line x1={selected.x} x2={selected.x} y1={top} y2={bottom} style={{ stroke: 'var(--color-text-muted)' }} strokeDasharray="3 4" />}
                {marks.map(mark => {
                    const cx = bars ? mark.x + (mark.index - (series.length - 1) / 2) * barWidth : mark.x;
                    const cy = y(mark.value);
                    return <g key={mark.key} role="button" tabIndex={0} aria-label={describe(mark)}
                        onPointerEnter={() => setActive(mark.key)} onFocus={() => setActive(mark.key)}
                        onClick={() => setActive(mark.key)} onKeyDown={event => {
                            if (event.key === 'Escape') setActive('');
                            if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setActive(mark.key); }
                        }}>
                        <title>{describe(mark)}</title>
                        {bars ? <rect x={cx - barWidth / 2} y={Math.min(cy, y(0))} width={barWidth}
                            height={Math.max(1, Math.abs(cy - y(0)))} style={{ fill: colors[mark.item.tone ?? 0] }} />
                            : <circle cx={cx} cy={cy} r="4" style={{ fill: colors[mark.item.tone ?? 0] }} />}
                        <circle cx={cx} cy={cy} r="10" fill="transparent" />
                        {series.length === 1 && marks.length <= Math.floor((right - left) / 42) &&
                            <text x={cx} y={cy - 8} textAnchor="middle" className={styles.axisLabel}>{number(mark.value)}</text>}
                    </g>;
                })}
            </svg>
            <div className={styles.historyInspection} aria-live="polite">{selected ? <>
                <strong>{dateLabel(selected.point.snapshotDate)}</strong>
                <span className={styles.inspectionValue}>{format(selected.value, metric)}</span>
                {(() => {
                    const previous = selected.item.points.slice(0, selected.i).reverse().find(point => point[metric] !== null);
                    if (!previous) return null;
                    const delta = selected.value - previous[metric]!;
                    return <span className={styles.trendBadge} data-trend={delta > 0 ? 'up' : delta < 0 ? 'down' : undefined}>{signed(delta)} so với {dateLabel(previous.snapshotDate)}</span>;
                })()}
                {series.length > 1 && <span className={styles.muted}>{seriesLabel(selected.item)}</span>}
                <span className={styles.muted}>{marketEvidenceLabel(selected.point.marketEvidence)}</span>
            </> : <span className={styles.muted}>Di chuột hoặc chọn một điểm để xem chi tiết.</span>}</div>
        </>}
    </div>;
}

function OccupationPicker({ select, excluded }: { select: (id: string, label: string) => void; excluded: string[] }) {
    const [query, setQuery] = useState('');
    const [page, setPage] = useState(0);
    const [attempt, retry] = useState(0);
    const key = JSON.stringify([query, page, attempt]);
    const [result, setResult] = useState<{ key: string; items: { id: string; label: string }[]; next?: boolean; error?: string }>();
    useEffect(() => {
        const controller = new AbortController();
        const timer = window.setTimeout(async () => {
            try {
                const data = await adminApi.occupations(query, page, controller.signal, 10);
                if (!controller.signal.aborted) setResult({ key, next: (page + 1) * 10 < data.totalElements,
                    items: data.content.map(item => ({ id: String(item.id), label: item.title + ' · ' + item.code })) });
            } catch (error) {
                if (!controller.signal.aborted) setResult({ key, items: [], error: adminError(error) });
            }
        }, 250);
        return () => { window.clearTimeout(timer); controller.abort(); };
    }, [key, query, page]);
    const current = result?.key === key ? result : undefined;
    return <AdminCombobox label="Thêm nghề so sánh" query={query} selectedId="" selectedLabel="" showSelection={false}
        items={(current?.items ?? []).filter(item => !excluded.includes(item.id))} loading={!current}
        error={current?.error ?? ''} page={page} hasNext={!!current?.next} onPage={setPage}
        onQuery={value => { setQuery(value); setPage(0); }} onRetry={() => retry(value => value + 1)}
        onSelect={item => select(item.id, item.label)} />;
}

type Choice = { id: string; label: string; region: string };
function Comparison({ choice, update }: {
    choice: Choice; update: (id: string, points: OccupationMarketPoint[] | null) => void;
}) {
    const [state, setState] = useState<{ error?: string; loaded?: boolean }>({});
    const [attempt, retry] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        getOccupationLmiHistory(Number(choice.id), controller.signal, choice.region).then(points => {
            if (!controller.signal.aborted) { update(choice.id + ':' + choice.region, points); setState({ loaded: true }); }
        }).catch(error => {
            if (!controller.signal.aborted) setState({ error: adminError(error) });
        });
        return () => controller.abort();
    }, [choice.id, choice.region, update, attempt]);
    if (state.error) return <p role="alert">{choice.label} · {state.error}{' '}
        <button className={styles.secondary} onClick={() => { setState({}); retry(value => value + 1); }}>Thử lại</button></p>;
    return state.loaded ? null : <p role="status">Đang tải {choice.label}…</p>;
}

function Records({ series }: { series: Series[] }) {
    const [sort, setSort] = useState({ column: 0, direction: -1 });
    const [page, setPage] = useState(0);
    const headers = ['Ngày thống kê', 'Nghề / kỳ', 'Khu vực',
        ...metricKeys.flatMap(metric => [metricLabels[metric], 'Δ ' + metricLabels[metric]]), 'Nguồn và phạm vi', 'Cập nhật'];
    const rows = series.flatMap(item => {
        const previous = new Map<HistoryMetric, number>();
        return item.points.map(point => [point.snapshotDate, item.tableLabel ?? item.label, regionLabel(item.region),
            ...metricKeys.flatMap(metric => {
                const value = point[metric];
                const prior = previous.get(metric);
                if (value !== null) previous.set(metric, value);
                return [value, value !== null && prior !== undefined ? value - prior : null];
            }), marketEvidenceLabel(point.marketEvidence) || 'Chưa xác định nguồn', point.updatedAt ?? null]);
    }).sort((a, b) => {
        const first = a[sort.column], second = b[sort.column];
        if (first === null || second === null) return Number(first === null) - Number(second === null);
        return sort.direction * (typeof first === 'number' && typeof second === 'number'
            ? first - second : String(first).localeCompare(String(second), 'vi'));
    });
    const current = Math.min(page, Math.max(0, Math.ceil(rows.length / 20) - 1));
    // Columns 3.. up to the source/updated columns hold metric values and their deltas.
    const numericColumns = new Set(headers.map((_, column) => column).filter(column => column >= 3 && column < headers.length - 2));
    // The occupation and region columns repeat the same value in single-series mode; hide them (CSV keeps them).
    const visibleColumns = headers.map((_, column) => column).filter(column =>
        !(column === 1 || column === 2) || rows.length < 2 || rows.some(row => row[column] !== rows[0][column]));
    function download() {
        const data = [headers, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n');
        const url = URL.createObjectURL(new Blob(['\uFEFF', data], { type: 'text/csv;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = 'lich-su-nhu-cau.csv';
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    return <>
        <div className={styles.recordsHead}>
            <h3>Chi tiết theo kỳ <span className={styles.muted}>· {rows.length} bản ghi</span></h3>
            <button className={styles.secondary} disabled={!rows.length} onClick={download} aria-label={`Xuất CSV (${rows.length} bản ghi)`}>Xuất CSV</button>
        </div>
        <div className={styles.tableWrap} tabIndex={0} role="region" aria-label="Bảng lịch sử nhu cầu, dùng phím mũi tên để cuộn ngang">
            <table className={`${styles.table} ${styles.historyTable}`}><caption>Δ so với quan sát hợp lệ trước đó trong cùng chuỗi đã lọc. Δ tăng trưởng tính theo điểm phần trăm.</caption>
                <thead><tr>{headers.map((label, column) => !visibleColumns.includes(column) ? null : <th key={label} scope="col" className={numericColumns.has(column) ? styles.num : undefined}
                    aria-sort={sort.column === column ? sort.direction === 1 ? 'ascending' : 'descending' : undefined}>
                    <button className={styles.textButton} onClick={() => {
                        setSort({ column, direction: sort.column === column ? -sort.direction : 1 }); setPage(0);
                    }}>{label}{sort.column === column ? sort.direction === 1 ? ' ↑' : ' ↓' : ''}</button></th>)}</tr></thead>
                <tbody>{rows.slice(current * 20, current * 20 + 20).map((row, i) => <tr key={i}>
                    {row.map((value, column) => !visibleColumns.includes(column) ? null : <td key={column}
                        className={numericColumns.has(column) ? styles.num : column === 0 || column === headers.length - 1 ? styles.nowrap : undefined}
                        data-empty={value === null && numericColumns.has(column) ? true : undefined}
                        data-trend={typeof value === 'number' && column % 2 === 0 && numericColumns.has(column) && value !== 0 ? (value > 0 ? 'up' : 'down') : undefined}>
                        {value === null ? 'Chưa có' : column === 0
                        ? dateLabel(String(value)) : column === headers.length - 1 ? <AuditTime value={String(value)} /> : typeof value === 'number' ? (column % 2 === 0 ? signed(value) : number(value)) : value}</td>)}</tr>)}</tbody>
            </table>
        </div>
        {rows.length > 20 && <div className={styles.actions}>
            <button className={styles.secondary} disabled={!current} onClick={() => setPage(current - 1)}>Trang trước</button>
            <span>Trang {current + 1} / {Math.ceil(rows.length / 20)}</span>
            <button className={styles.secondary} disabled={(current + 1) * 20 >= rows.length} onClick={() => setPage(current + 1)}>Trang sau</button>
        </div>}
    </>;
}

export function AdminLmiHistory({ points, occupation, occupationId, region, regions, metric, bars, range, bounded, controls, chartActions }: {
    points: OccupationMarketPoint[]; occupation: string; occupationId: string; region: string; regions: string[];
    metric: HistoryMetric; bars: boolean; range: Range; bounded: boolean; controls?: ReactNode; chartActions?: ReactNode;
}) {
    const [mode, setMode] = useState<Mode>('single');
    const [choices, setChoices] = useState<Choice[]>([]);
    const [hidden, setHidden] = useState<string[]>([]);
    const [records, setRecords] = useState<Record<string, OccupationMarketPoint[] | null>>({});
    const update = useCallback((key: string, value: OccupationMarketPoint[] | null) =>
        setRecords(current => ({ ...current, [key]: value })), []);
    if (!bounded) {
        const dates = Object.values(records).flatMap(items => (items ?? []).map(item => timestamp(item.snapshotDate)));
        range = dates.reduce((bounds, time) => ({ start: Math.min(bounds.start, time), end: Math.max(bounds.end, time) }), range);
    }
    const current = filterHistory(points, region, range);
    const previous = preceding(range);
    const periodMode = mode === 'period' && bounded;
    const labelRange = (value: Range) => dateLabel(iso(value.start)) + ' – ' + dateLabel(iso(value.end));
    const series: Series[] = [{ label: periodMode ? 'Kỳ hiện tại · ' + labelRange(range) : occupation, region, points: current }];
    if (periodMode) series.push({ label: 'Kỳ trước · ' + labelRange(previous), region,
        points: filterHistory(points, region, previous), shift: range.start - previous.start });
    for (const choice of choices) {
        const data = records[choice.id + ':' + choice.region];
        if (data) series.push({ label: choice.label, tableLabel: mode === 'region' ? occupation : undefined,
            region: choice.region, points: filterHistory(data, choice.region, range) });
    }
    const demand = summarize(current, 'demandScore'), jobs = summarize(current, 'openJobPostingsCount');
    const coverage = monthlyCoverage(current, range);
    const latestUpdate = current.reduce((last, point) => Math.max(last, point.updatedAt ? Date.parse(point.updatedAt) : 0), 0);
    const sampled = region.startsWith('TECHJOBS_');
    const trend = (delta: number | null) => delta === null ? undefined : delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat';
    const kpis: { label: string; value: string; delta?: string; tone?: string; note: string }[] = [
        { label: 'Điểm nhu cầu mới nhất', value: format(demand.value, 'demandScore'),
            delta: demand.delta !== null ? signed(demand.delta) + ' điểm' : undefined, tone: trend(demand.delta),
            note: demand.date ? 'Ngày ' + dateLabel(demand.date) : 'Chưa có ngày ghi nhận' },
        { label: 'Tin tuyển dụng mới nhất', value: format(jobs.value, 'openJobPostingsCount'),
            delta: jobs.delta !== null ? signed(jobs.delta) + ' tin' + (jobs.percent !== null ? ` (${signed(jobs.percent)}%)` : '') : undefined,
            tone: trend(jobs.delta), note: jobs.date ? 'Ngày ' + dateLabel(jobs.date) : 'Chưa có ngày ghi nhận' },
        { label: 'Điểm nhu cầu trung bình', value: format(demand.average, 'demandScore'), note: demand.count + ' quan sát trong kỳ' },
        { label: 'Độ phủ theo tháng', value: coverage.observed + ' / ' + coverage.months, note: 'Tháng có dữ liệu' },
    ];
    const visible = series.map((item, tone) => ({ ...item, tone })).filter(item => !hidden.includes(item.label));
    const add = (choice: Choice) => setChoices(items => items.length >= 2 ||
        items.some(item => item.id === choice.id && item.region === choice.region) ? items : [...items, choice]);
    return <>
        <div className={styles.chartToolbar}>
            {controls}
            <Select className={styles.field} label="Chế độ phân tích" value={mode} onChange={value => {
                setMode(value as Mode); setChoices([]); setRecords({}); setHidden([]);
            }} options={[{ value: 'single', label: 'Theo dõi đơn' }, { value: 'occupation', label: 'So sánh nghề nghiệp', disabled: sampled }, { value: 'region', label: 'So sánh khu vực', disabled: sampled }, { value: 'period', label: 'So sánh giai đoạn' }]} />
        </div>
        {mode === 'occupation' && choices.length < 2 && <OccupationPicker
            excluded={[occupationId, ...choices.map(item => item.id)]}
            select={(id, label) => { if (id !== occupationId) add({ id, label, region }); }} />}
        {mode === 'region' && choices.length < 2 && <Select className={styles.field} label="Thêm khu vực" placeholder="Chọn khu vực" value="" onChange={value => {
            if (value) add({ id: occupationId, region: value, label: regionLabel(value) });
        }} options={regions.filter(value => value !== region && !choices.some(item => item.region === value))
            .filter(value => !value.startsWith('TECHJOBS_'))
            .map(value => ({ value, label: regionLabel(value) }))} />}
        {choices.map(choice => <div key={choice.id + ':' + choice.region} className={styles.historyChoice}>
            <button className={styles.secondary} onClick={() => {
                setChoices(items => items.filter(item => item !== choice));
                setHidden(items => items.filter(label => label !== choice.label));
                update(choice.id + ':' + choice.region, null);
            }}>Bỏ {choice.label}</button>
            <Comparison choice={choice} update={update} />
        </div>)}
        {mode === 'period' && <p>{bounded ? 'Hai kỳ có cùng số ngày. Trục ngang biểu diễn ngày tương ứng trong kỳ hiện tại.'
            : 'Chọn khoảng thời gian hữu hạn để xác định kỳ trước tương đương.'}</p>}
        {sampled && <p className={styles.muted}>Mẫu tin TechJobs dùng mốc riêng cho từng phạm vi; chỉ so sánh theo kỳ của cùng chuỗi.</p>}
        <div className={styles.historyKpis}>{kpis.map(kpi => <article key={kpi.label}>
            <span className={styles.kpiLabel}>{kpi.label}</span>
            <span className={styles.kpiValueRow}><strong>{kpi.value}</strong>
                {kpi.delta && <span className={styles.trendBadge} data-trend={kpi.tone}>{kpi.tone === 'up' ? '▲ ' : kpi.tone === 'down' ? '▼ ' : ''}{kpi.delta}</span>}</span>
            <small>{kpi.note}</small>
        </article>)}</div>
        <section className={styles.chartCard} aria-label="Biểu đồ lịch sử">
        <header className={styles.chartCardHead}>
            <div className={styles.chartCardTitle}>
                <h3>{metricLabels[metric]}</h3>
                <span className={styles.muted}>{labelRange(range)}{latestUpdate ? <> · cập nhật <AuditTime value={new Date(latestUpdate).toISOString()} /></> : null}</span>
            </div>
            {chartActions}
        </header>
        {series.length > 1 && <div className={styles.historyLegend}>{series.map((item, index) => {
            const stats = summarize(item.points, metric);
            const baseline = summarize(series[0].points, metric);
            const shift = (item.shift ?? 0) / day;
            const comparable = stats.value !== null && baseline.value !== null && stats.date && baseline.date &&
                timestamp(stats.date) + shift * day === timestamp(baseline.date);
            return <div key={item.label}><label><input type="checkbox" checked={!hidden.includes(item.label)}
                onChange={() => setHidden(items => items.includes(item.label) ? items.filter(label => label !== item.label) : [...items, item.label])} />
                <span style={{ color: colors[index] }}>{seriesLabel(item)}</span></label>
                <small>{format(stats.value, metric)}{stats.date && ' · ' + dateLabel(stats.date)} · TB {format(stats.average, metric)}
                    {index > 0 && comparable && ' · Δ với chuỗi chính ' + signed(stats.value! - baseline.value!)}</small></div>;
        })}</div>}
        <Chart series={visible} range={range} metric={metric} bars={bars} />
        </section>
        <section className={styles.recordsSection} aria-label="Chi tiết theo kỳ"><Records series={visible} /></section>
    </>;
}
