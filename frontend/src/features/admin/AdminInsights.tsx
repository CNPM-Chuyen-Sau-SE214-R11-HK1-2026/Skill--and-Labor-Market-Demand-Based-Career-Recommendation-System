import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from './adminApi';
import { ActionButton, OperationNotice } from './AdminActions';
import { marketNumber, regionLabel } from './marketLabels';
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
    return <section className={styles.panel} aria-labelledby="demand-ranking-title">
        <h2 id="demand-ranking-title" className={styles.sectionTitle}>Xếp hạng nhu cầu theo nghề</h2>
        <p className={styles.muted}>Tối đa 10 nghề có số liệu trong cùng khu vực và ngày thống kê.</p>
        <form className={styles.toolbar} onSubmit={e => { e.preventDefault(); setFilters({ region, snapshotDate }); }}>
            <label className={styles.field}>Khu vực
                <select required value={region} onChange={e => setRegion(e.target.value)}>
                    <option value="">Chọn khu vực</option>
                    {regions.data?.filter(area => !area.startsWith('TECHJOBS_')).map(area => <option key={area} value={area}>{regionLabel(area)}</option>)}
                </select>
            </label>
            <label className={styles.field}>Ngày thống kê
                <input type="date" required value={snapshotDate} onChange={e => setSnapshot(e.target.value)} />
            </label>
            <ActionButton type="submit">Xem xếp hạng</ActionButton>
        </form>
        {regions.error && <OperationNotice tone="error">Không tải được khu vực. <ActionButton tone="neutral" onClick={regions.retry}>Thử lại</ActionButton></OperationNotice>}
        {filters && ranking.loading && <p role="status">Đang tải xếp hạng…</p>}
        {ranking.error && <OperationNotice tone="error">{ranking.error} <ActionButton tone="neutral" onClick={ranking.retry}>Thử lại</ActionButton></OperationNotice>}
        {filters && ranking.data && <>
            <p>{regionLabel(filters.region)} · {filters.snapshotDate} · Điểm nhu cầu /100</p>
            {ranking.data.length ? <ol className={styles.rankingList}>{ranking.data.map(row => <li key={row.id}>
                <div><strong>{row.occupationTitle}</strong> <small>{row.occupationCode}</small></div>
                <meter min={0} max={100} value={row.demandScore} aria-label={`Điểm nhu cầu của ${row.occupationTitle}`} />
                <span>{marketNumber(row.demandScore)}/100</span>
            </li>)}</ol> : <p role="status">Không có bản ghi cho khu vực và ngày này.</p>}
        </>}
    </section>;
}

function RecommendationSummary() {
    const [days, setDays] = useState(30);
    const load = useCallback((signal: AbortSignal) => adminApi.recommendationAnalytics(days, signal), [days]);
    const summary = useAdminResource(load);
    return <section className={styles.panel} aria-labelledby="recommendation-summary-title">
        <h2 id="recommendation-summary-title" className={styles.sectionTitle}>Kết quả gợi ý đã ghi nhận</h2>
        <label className={styles.field}>Khoảng thời gian
            <select value={days} onChange={e => setDays(Number(e.target.value))}>
                <option value={30}>30 ngày gần nhất</option><option value={90}>90 ngày gần nhất</option>
            </select>
        </label>
        {summary.loading && <p role="status">Đang tải thống kê gợi ý…</p>}
        {summary.error && <OperationNotice tone="error">{summary.error} <ActionButton tone="neutral" onClick={summary.retry}>Thử lại</ActionButton></OperationNotice>}
        {summary.data && <>
            <dl className={styles.auditDetails}>
                <dt>Bản ghi kết quả</dt><dd>{marketNumber(summary.data.loggedResults)}</dd>
                <dt>Kỳ báo cáo</dt><dd>{new Date(summary.data.from).toLocaleString('vi-VN')} – {new Date(summary.data.to).toLocaleString('vi-VN')}</dd>
                <dt>Điểm phù hợp trung bình /100</dt><dd>{marketNumber(summary.data.averageScore)}</dd>
            </dl>
            {summary.data.topOccupations.length > 0 ? <>
                <h3>Nghề đứng đầu nhiều nhất</h3>
                <ol className={styles.rankingList}>{summary.data.topOccupations.map(row => <li key={row.code}>
                    <span>{row.label} ({row.code})</span><strong>{marketNumber(row.count)} bản ghi</strong>
                </li>)}</ol>
            </> : <p role="status">Chưa có kết quả gợi ý được lưu trong kỳ.</p>}
        </>}
    </section>;
}

function QualitySummary() {
    const quality = useAdminResource(adminApi.dataQuality);
    return <section className={styles.panel} aria-labelledby="quality-summary-title">
        <div className={styles.sectionHeading}>
            <h2 id="quality-summary-title" className={styles.sectionTitle}>Chất lượng danh mục</h2>
            <Link className={styles.textButton} to="/admin/data-quality">Xem các mục cần bổ sung</Link>
        </div>
        {quality.loading && <p role="status">Đang tải thống kê danh mục…</p>}
        {quality.error && <OperationNotice tone="error">{quality.error} <ActionButton tone="neutral" onClick={quality.retry}>Thử lại</ActionButton></OperationNotice>}
        {quality.data && <>
            <dl className={styles.auditDetails}>
                <dt>Nghề thiếu kỹ năng</dt><dd>{marketNumber(quality.data.occupationsWithoutSkills)}</dd>
                <dt>Nghề chưa có LMI</dt><dd>{marketNumber(quality.data.occupationsWithoutLmi)}</dd>
                <dt>Kỹ năng chưa gắn với nghề</dt><dd>{marketNumber(quality.data.unusedSkills)}</dd>
            </dl>
            <p className={styles.muted}>Toàn danh mục · {new Date(quality.data.generatedAt).toLocaleString('vi-VN')}</p>
        </>}
    </section>;
}

export function AdminInsights() {
    return <div className={styles.insightsGrid}><DemandRanking /><RecommendationSummary /><QualitySummary /></div>;
}
