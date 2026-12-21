import { useCallback, useState } from 'react';
import { formatDateTimeVi } from '../../utils/formatters';
import { Select } from '../../components/common/Select';
import { DateInput } from '../../components/common/DateInput';
import { Link } from 'react-router-dom';
import { adminApi } from './adminApi';
import { ActionButton, OperationNotice } from './AdminActions';
import { marketNumber, regionLabel, snapshotLabel } from './marketLabels';
import { useAdminResource } from './useAdminResource';
import styles from './Admin.module.css';

function DemandRanking() {
    const regions = useAdminResource(adminApi.lmiRegions);
    const [region, setRegion] = useState('');
    const [snapshotDate, setSnapshot] = useState('');
    const [filters, setFilters] = useState<{ region: string; snapshotDate: string }>();
    const load = useCallback((signal: AbortSignal) =>
        filters ? adminApi.lmiRanking(filters, signal) : Promise.resolve([]), [filters]);
    const ranking = useAdminResource(load);
    return <section className={`${styles.panel} ${styles.insightCard}`} aria-labelledby="demand-ranking-title">
        <header className={styles.insightHead}><h2 id="demand-ranking-title">Xếp hạng nhu cầu theo nghề</h2></header>
        <form className={styles.insightForm} onSubmit={e => { e.preventDefault(); setFilters({ region, snapshotDate }); }}>
            <Select className={styles.field} label="Khu vực" placeholder="Chọn khu vực" value={region} onChange={setRegion} options={(regions.data ?? []).filter(area => !area.startsWith('TECHJOBS_')).map(area => ({ value: area, label: regionLabel(area) }))} />
            <DateInput label="Ngày thống kê" required value={snapshotDate} onChange={setSnapshot} />
            <ActionButton type="submit" disabled={!region || !snapshotDate}>Xem xếp hạng</ActionButton>
        </form>
        {regions.error && <OperationNotice tone="error">Không tải được khu vực. <ActionButton tone="neutral" onClick={regions.retry}>Thử lại</ActionButton></OperationNotice>}
        {filters && ranking.loading && <p role="status">Đang tải xếp hạng…</p>}
        {ranking.error && <OperationNotice tone="error">{ranking.error} <ActionButton tone="neutral" onClick={ranking.retry}>Thử lại</ActionButton></OperationNotice>}
        {filters && ranking.data && <>
            <p className={styles.insightMeta}>{regionLabel(filters.region)} · {snapshotLabel(filters.snapshotDate)} · điểm /100</p>
            {ranking.data.length ? <ol className={styles.rankList}>{ranking.data.map((row, index) => <li key={row.id}>
                <span className={styles.rankNo}>{index + 1}</span>
                <span className={styles.rankName}><strong title={row.occupationTitle}>{row.occupationTitle}</strong><small>{row.occupationCode}</small>
                    <meter min={0} max={100} value={row.demandScore} aria-label={`Điểm nhu cầu của ${row.occupationTitle}`} /></span>
                <span className={styles.rankValue}>{marketNumber(row.demandScore)}</span>
            </li>)}</ol> : <p role="status">Không có bản ghi cho khu vực và ngày này.</p>}
        </>}
    </section>;
}

function RecommendationSummary() {
    const [days, setDays] = useState(30);
    const load = useCallback((signal: AbortSignal) => adminApi.recommendationAnalytics(days, signal), [days]);
    const summary = useAdminResource(load);
    return <section className={`${styles.panel} ${styles.insightCard}`} aria-labelledby="recommendation-summary-title">
        <header className={styles.insightHead}><h2 id="recommendation-summary-title">Kết quả gợi ý đã ghi nhận</h2></header>
        <Select className={styles.field} label="Khoảng thời gian" value={String(days)} onChange={value => setDays(Number(value))} options={[{ value: '30', label: '30 ngày gần nhất' }, { value: '90', label: '90 ngày gần nhất' }]} />
        {summary.loading && <p role="status">Đang tải thống kê gợi ý…</p>}
        {summary.error && <OperationNotice tone="error">{summary.error} <ActionButton tone="neutral" onClick={summary.retry}>Thử lại</ActionButton></OperationNotice>}
        {summary.data && <>
            <div className={styles.insightFigures}>
                <div><span>Bản ghi kết quả</span><strong>{marketNumber(summary.data.loggedResults)}</strong></div>
                <div><span>Điểm phù hợp TB</span><strong>{marketNumber(summary.data.averageScore)}<small>/100</small></strong></div>
            </div>
            <p className={styles.insightMeta} title={`${formatDateTimeVi(summary.data.from)} – ${formatDateTimeVi(summary.data.to)}`}>
                Kỳ {formatDateTimeVi(summary.data.from).slice(0, 10)} – {formatDateTimeVi(summary.data.to).slice(0, 10)}</p>
            {summary.data.topOccupations.length > 0 ? <>
                <h3 className={styles.insightSub}>Nghề đứng đầu nhiều nhất</h3>
                <ol className={styles.rankList}>{summary.data.topOccupations.map((row, index) => <li key={row.code}>
                    <span className={styles.rankNo}>{index + 1}</span>
                    <span className={styles.rankName}><strong title={row.label ?? undefined}>{row.label}</strong><small>{row.code}</small></span>
                    <span className={styles.rankValue}>{marketNumber(row.count)}<small> lần</small></span>
                </li>)}</ol>
            </> : <p role="status">Chưa có kết quả gợi ý được lưu trong kỳ.</p>}
        </>}
    </section>;
}

function QualitySummary() {
    const quality = useAdminResource(adminApi.dataQuality);
    return <section className={`${styles.panel} ${styles.insightCard}`} aria-labelledby="quality-summary-title">
        <header className={styles.insightHead}>
            <h2 id="quality-summary-title">Chất lượng danh mục</h2>
            <Link className={styles.textButton} to="/admin/data-quality">Xem chi tiết →</Link>
        </header>
        {quality.loading && <p role="status">Đang tải thống kê danh mục…</p>}
        {quality.error && <OperationNotice tone="error">{quality.error} <ActionButton tone="neutral" onClick={quality.retry}>Thử lại</ActionButton></OperationNotice>}
        {quality.data && <>
            <dl className={styles.statList}>{([
                ['Nghề thiếu kỹ năng', quality.data.occupationsWithoutSkills],
                ['Nghề chưa có LMI', quality.data.occupationsWithoutLmi],
                ['Kỹ năng chưa gắn với nghề', quality.data.unusedSkills],
            ] as const).map(([label, count]) => <div key={label}>
                <dt>{label}</dt>
                <dd><span className={styles.statusBadge} data-tone={count ? 'warning' : undefined}>{count ? marketNumber(count) + ' cần bổ sung' : 'Đủ'}</span></dd>
            </div>)}</dl>
            <p className={styles.insightMeta}>Cập nhật {formatDateTimeVi(quality.data.generatedAt)}</p>
        </>}
    </section>;
}

export function AdminInsights() {
    return <div className={styles.insightsGrid}><DemandRanking /><RecommendationSummary /><QualitySummary /></div>;
}
