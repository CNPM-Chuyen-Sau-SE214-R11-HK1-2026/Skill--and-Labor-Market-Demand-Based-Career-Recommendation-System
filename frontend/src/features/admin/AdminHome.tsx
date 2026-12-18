import { AdminCombobox } from './AdminCombobox';
import { canLoadRegionalHistory } from './adminReadScope';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi, adminError } from './adminApi';
import type { AuditEvent } from './adminApi';
import { useAuth } from '../../hooks/useAuth';
import { actionLabel, targetLabel } from './auditLabels';
import type { Stats } from './model';
import type { OccupationMarketPoint, OccupationSummary } from '../occupations/types/occupation.types';
import { getOccupationLmiHistory } from '../occupations/services/occupationService';
import styles from './Admin.module.css';

const metrics: [keyof Stats, string, string][] = [
    ['totalUsers', 'Tài khoản', '♙'], ['totalProfiles', 'Hồ sơ ứng viên', '▣'],
    ['totalOccupations', 'Nghề nghiệp', '⌘'], ['totalSkills', 'Kỹ năng', '◇'],
    ['totalLmiRecords', 'Bản ghi thị trường', '▥'], ['totalRecommendationLogs', 'Lượt gợi ý', '↗'],
];
const sections = [
    { to: '/admin/taxonomy', title: 'Danh mục nghề & kỹ năng', text: 'Quản lý danh mục chuẩn và kỹ năng theo nghề.', tone: 'lavender' },
    { to: '/admin/lmi', title: 'Dữ liệu thị trường', text: 'Kiểm tra và nhập dữ liệu LMI đã được xác thực.', tone: 'mint' },
    { to: '/admin/users', title: 'Người dùng & quyền', text: 'Tra cứu tài khoản, trạng thái và vai trò.', tone: 'yellow' },
];
const dateLabel = (value: string) => new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`));

function DemandChart({ points, metric }: { points: OccupationMarketPoint[]; metric: "demandScore" | "openJobPostingsCount" }) {
    const valid = points.filter(point => point[metric] !== null);
    if (!valid.length) return <p className={styles.muted}>Chưa có dữ liệu trong kỳ đã chọn.</p>;
    const width = 640; const height = 220; const left = 44; const right = 12; const top = 12; const bottom = 34;
    const dates = points.map(point => Date.parse(`${point.snapshotDate}T00:00:00Z`));
    const minDate = Math.min(...dates), maxDate = Math.max(...dates);
    const x = (index: number) => left + (maxDate === minDate ? (width - left - right) / 2 : (dates[index]-minDate) * (width-left-right) / (maxDate-minDate));
    const label = metric === "demandScore" ? "Điểm nhu cầu" : "Số tin tuyển dụng";
    const maximum = metric === "demandScore" ? 100 : Math.max(4, Math.ceil(Math.max(...valid.map(point => point[metric] ?? 0)) / 4) * 4);
    const y = (score: number) => top + (maximum - score) * (height - top - bottom) / maximum;
    let inSegment = false;
    const line = points.map((point, index) => {
        if (point[metric] === null) { inSegment = false; return ''; }
        const command = inSegment ? 'L' : 'M';
        inSegment = true;
        return `${command} ${x(index)} ${y(point[metric])}`;
    }).filter(Boolean).join(' ');
    return <div className={styles.chartWrap}>
        <svg className={styles.chart} viewBox={`0 0 ${width} ${height}`} role="img" aria-labelledby="demand-chart-title demand-chart-desc">
            <title id="demand-chart-title">{label} theo ngày thống kê</title>
            <desc id="demand-chart-desc">Biểu đồ đường. Bảng bên dưới chứa các giá trị và ngày tương ứng.</desc>
            {[0, maximum / 4, maximum / 2, maximum * .75, maximum].map(tick => <g key={tick}><line x1={left} x2={width - right} y1={y(tick)} y2={y(tick)} className={styles.gridLine} /><text x={left - 8} y={y(tick) + 4} textAnchor="end" className={styles.axisLabel}>{tick}</text></g>)}
            <path d={line} className={styles.chartLine} />
            {points.map((point, index) => point[metric] === null ? null : <circle key={`${point.snapshotDate}-${point.region}-${index}`} cx={x(index)} cy={y(point[metric])} r="4" className={styles.chartPoint}><title>{`${dateLabel(point.snapshotDate)} · ${point[metric]} · ${point.region || 'Không ghi vùng'}`}</title></circle>)}
            {points.filter((_, index) => index === 0 || index === points.length - 1 || (points.length > 4 && index % Math.ceil(points.length / 4) === 0)).map(point => <text key={`${point.snapshotDate}-${point.region}`} x={x(points.indexOf(point))} y={height - 8} textAnchor="middle" className={styles.axisLabel}>{new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', timeZone: 'UTC' }).format(new Date(`${point.snapshotDate}T00:00:00Z`))}</text>)}
        </svg>
        <p className={styles.chartLegend}><span aria-hidden="true" /> {label}</p>
    </div>;
}

export default function AdminHome() {
    const { user } = useAuth();
    const [stats, setStats] = useState<Stats | null>(null);
    const [statsLoading, setStatsLoading] = useState(true);
    const [occupations, setOccupations] = useState<OccupationSummary[]>([]);
    const [occupationError, setOccupationError] = useState('');
    const [occupationAttempt, setOccupationAttempt] = useState(0);
    const [occupationLoading, setOccupationLoading] = useState(true);
    const [occupationId, setOccupationId] = useState('');
    const [region, setRegion] = useState('');
    const [history, setHistory] = useState<{ key: string; points: OccupationMarketPoint[] }>();
    const historyKey = JSON.stringify([occupationId, region]);
    const points = history?.key === historyKey ? history.points : [];
    const [historyError, setHistoryError] = useState('');
    const [historyLoading, setHistoryLoading] = useState(false);
    const reloadHistory = useRef<() => void>(() => {});
    const [activeUsers, setActiveUsers] = useState<number | null>(null);
    const [auditEvents, setAuditEvents] = useState<AuditEvent[] | null>(null);
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
    const [refreshing, setRefreshing] = useState(false);
    const [refreshError, setRefreshError] = useState('');
    const [activityError, setActivityError] = useState('');
    const [auditError, setAuditError] = useState('');
    const refreshLock = useRef(false);
    const refreshController = useRef<AbortController | null>(null);
    const [occupationQuery, setOccupationQuery] = useState('');
    const [occupationPage, setOccupationPage] = useState(0);
    const [occupationTotal, setOccupationTotal] = useState(0);
    const [regionCatalog, setRegionCatalog] = useState<{ id: string; values: string[]; error?: string }>();
    const [regionAttempt, setRegionAttempt] = useState(0);
    const regionOptions = regionCatalog?.id === occupationId ? regionCatalog.values : [];
    const regionReady = regionCatalog?.id === occupationId;
    const regionError = regionReady ? regionCatalog?.error : undefined;
    const validRegion = canLoadRegionalHistory(occupationId, region, regionCatalog);
    const [greeting, setGreeting] = useState('sáng');
    const [metric, setMetric] = useState<"demandScore" | "openJobPostingsCount">("demandScore");
    const [period, setPeriod] = useState('365');
    const [selectedOccupationLabel, setSelectedOccupationLabel] = useState('');

    useEffect(() => {
        const update = () => {
            const hour = new Date().getHours();
            setGreeting(hour < 5 || hour >= 18 ? 'tối' : hour < 11 ? 'sáng' : hour < 14 ? 'trưa' : 'chiều');
        };
        update(); const id=window.setInterval(update,60_000); return()=>window.clearInterval(id);
    }, []);

    useEffect(() => {
        if (!occupationId) return;
        const controller = new AbortController();
        adminApi.occupationRegions(Number(occupationId), controller.signal).then(values=>{ if(!controller.signal.aborted) {setRegion(values.includes('NATIONAL') ? 'NATIONAL' : values[0] ?? ''); setRegionCatalog({ id: occupationId, values });} }).catch(error => { if (!controller.signal.aborted) { setRegion(''); setRegionCatalog({ id: occupationId, values: [], error: adminError(error) }); } });
        return()=>controller.abort();
    }, [occupationId, regionAttempt]);

    useEffect(() => {
        const controller = new AbortController();
        const timer = window.setTimeout(() => { setOccupationError(''); setOccupationLoading(true);
        adminApi.occupations(occupationQuery, occupationPage, controller.signal, 10).then(data => {
            if (!controller.signal.aborted) {
                setOccupations(data.content);
                setOccupationTotal(data.totalElements);
                setOccupationId(current => current || (!occupationQuery && data.content[0] ? String(data.content[0].id) : ''));
                if (!occupationId && !occupationQuery && data.content[0]) setSelectedOccupationLabel(`${data.content[0].title} · ${data.content[0].code}`);
            }
        }).catch(err => { if (!controller.signal.aborted) setOccupationError(adminError(err)); }).finally(() => {if(!controller.signal.aborted)setOccupationLoading(false);}); }, 250);
        return () => {window.clearTimeout(timer); controller.abort();};
    }, [occupationAttempt, occupationQuery, occupationPage]);

    useEffect(() => {
        if (!validRegion) return;
        const controller = new AbortController();
        let pending = false;
        const load = async () => {
            if (pending || document.hidden || controller.signal.aborted) return;
            pending = true;
            setHistoryError('');
            try {
                const data = await getOccupationLmiHistory(Number(occupationId), controller.signal, region);
                if (!controller.signal.aborted) {
                    setHistory({ key: historyKey, points: [...data].sort((a, b) => a.snapshotDate.localeCompare(b.snapshotDate)) });
                }
            } catch (error) {
                if (!controller.signal.aborted) setHistoryError(adminError(error));
            } finally {
                pending = false;
                if (!controller.signal.aborted) setHistoryLoading(false);
            }
        };
        reloadHistory.current = load;
        setHistoryLoading(true);
        void load();
        const timer = window.setInterval(load, 30_000);
        document.addEventListener('visibilitychange', load);
        return () => {
            reloadHistory.current = () => {};
            controller.abort();
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', load);
        };
    }, [occupationId, region, historyKey, validRegion]);

    const filteredPoints = useMemo(() => {
        const normalizedRegion = region.trim().toLocaleUpperCase('vi');
        const cutoff = period === 'all' ? null : new Date();
        if (cutoff) cutoff.setUTCDate(cutoff.getUTCDate() - Number(period));
        return points.filter(point => (!normalizedRegion || point.region.toLocaleUpperCase('vi') === normalizedRegion)
            && (!cutoff || point.snapshotDate >= cutoff.toISOString().slice(0, 10)));
    }, [points, region, period]);
    const selectedOccupation = occupations.find(item => String(item.id) === occupationId);
    const regions = regionOptions;
    const regionLabel = (code: string) => ({ NATIONAL: 'Toàn quốc', HCMC: 'TP. Hồ Chí Minh', HANOI: 'Hà Nội', DANANG: 'Đà Nẵng' } as Record<string, string>)[code] ?? code;
    const resultCount = filteredPoints.length;

    const refreshVisible = async () => {
        if((refreshLock.current && !refreshController.current?.signal.aborted) || document.visibilityState!=='visible') return;
        refreshLock.current = true;
        setRefreshing(true);
        const controller = new AbortController();
        refreshController.current = controller;
        async function read<T>(request: Promise<T>, commit: (value: T) => void, fail: (value: string) => void) {
            try {
                const value = await request;
                if (!controller.signal.aborted) { commit(value); fail(''); }
            } catch (error) {
                if (!controller.signal.aborted) fail(adminError(error));
            }
        }
        try {
            await Promise.all([
                read(adminApi.stats(controller.signal), value => { setStats(value); setLastUpdated(new Date()); setStatsLoading(false); }, error => { setRefreshError(error); setStatsLoading(false); }),
                read(adminApi.activitySummary(controller.signal), value => setActiveUsers(value.activeUsers), setActivityError),
                read(adminApi.auditEvents({ page: 0, size: 6 }, controller.signal), value => setAuditEvents(value.content), setAuditError),
            ]);
        }
        finally {
            if (refreshController.current === controller && !controller.signal.aborted) {
                refreshController.current = null;
                refreshLock.current = false;
                setRefreshing(false);
                setStatsLoading(false);
            }
        }
    };
    useEffect(()=>{ void refreshVisible(); const id=window.setInterval(()=>{ if(document.visibilityState==='visible') void refreshVisible(); },30_000); const visible=()=>{if(document.visibilityState==='visible') void refreshVisible();}; document.addEventListener('visibilitychange',visible); return()=>{window.clearInterval(id);document.removeEventListener('visibilitychange',visible);refreshController.current?.abort();}; },[]);

    return <div className={`${styles.page} ${styles.dashboardPage}`}>
        <header className={`${styles.heading} ${styles.dashboardHeading}`}>
            <div><h1>Tổng quan quản trị</h1><p>Chào buổi {greeting}{user?.fullName?.trim() ? `, ${user.fullName.trim().split(/\s+/).slice(-1)[0]}` : ''}!</p></div>
            <Link className={styles.button} to="/admin/taxonomy">Quản lý danh mục <span aria-hidden="true">→</span></Link>
        </header>

        <section aria-label="Thống kê hệ thống" className={styles.statsSection}>
            <div className={styles.sectionHeading}><h2 className={styles.sectionTitle}>Chỉ số hệ thống</h2>
                <div className={styles.refreshGroup}><span className={styles.muted}>{lastUpdated ? `Chỉ số cập nhật lúc ${new Intl.DateTimeFormat('vi-VN',{hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(lastUpdated)}` : 'Chưa cập nhật'}</span><button className={styles.textButton} disabled={refreshing} type="button" aria-label="Làm mới dữ liệu tổng quan" onClick={() => { void refreshVisible(); reloadHistory.current(); }}><span className={refreshing?styles.spin:''} aria-hidden="true">⟳</span> Làm mới</button></div></div>
            {refreshError && <p className={styles.muted} role="status">Chưa thể làm mới dữ liệu: {refreshError}</p>}
            {!stats && refreshError && <p className={styles.error} role="alert">Chưa tải được chỉ số tổng quan. {refreshError}</p>}
            <div className={styles.metricGrid}>{metrics.map(([key, label, icon], index) => <article key={key} className={`${styles.metric} ${styles[`metricTone${index + 1}`]}`}>
                    <span className={styles.metricTop}><span className={styles.metricIcon} aria-hidden="true">{icon}</span><span className={styles.metricLabel}>{label}</span></span><strong>{stats ? stats[key].toLocaleString('vi-VN') : statsLoading ? <span role="status" className={styles.loadingText}>Đang tải…</span> : 'Chưa có dữ liệu'}</strong>
                </article>)}</div>

        </section>

        <div className={styles.workspaceGrid}>
            <section className={styles.panel} aria-labelledby="lmi-heading">
                <div className={styles.sectionHeading}><div><span className={styles.eyebrow}>THỊ TRƯỜNG LAO ĐỘNG</span><h2 id="lmi-heading" className={styles.sectionTitle}>Lịch sử nhu cầu</h2><p className={styles.muted}>Theo dõi điểm nhu cầu theo thời gian cho một nghề.</p></div><Link className={styles.textButton} to="/admin/lmi">Nhập dữ liệu <span aria-hidden="true">→</span></Link></div>
                <div className={styles.filterBar}>
                    <AdminCombobox label="Tìm và chọn nghề" selectedId={occupationId} selectedLabel={selectedOccupationLabel}
                        query={occupationQuery} items={occupations.map(item => ({ id: String(item.id), label: `${item.title} · ${item.code}` }))}
                        loading={occupationLoading} error={occupationError} page={occupationPage} hasNext={(occupationPage + 1) * 10 < occupationTotal}
                        onQuery={value => { setOccupationLoading(true); setOccupationError(''); setOccupationQuery(value); setOccupationPage(0); }}
                        onPage={page => { setOccupationLoading(true); setOccupationPage(page); }}
                        onRetry={() => { setOccupationLoading(true); setOccupationAttempt(value => value + 1); }}
                        onSelect={item => { setOccupationId(item.id); setSelectedOccupationLabel(item.label); }} />
                    <label className={styles.field}>Khu vực<select value={region} onChange={event => setRegion(event.target.value)}><option value="" disabled>Chọn khu vực</option>{regions.map(value => <option key={value} value={value}>{regionLabel(value)}</option>)}</select></label>
                    <label className={styles.field}>Khoảng thời gian<select value={period} onChange={event => setPeriod(event.target.value)}><option value="30">30 ngày</option><option value="90">90 ngày</option><option value="365">12 tháng</option><option value="all">Toàn bộ</option></select></label>
                </div>
                <label className={styles.field}>Chỉ số biểu đồ
                    <select value={metric} onChange={event => setMetric(event.target.value === 'openJobPostingsCount' ? 'openJobPostingsCount' : 'demandScore')}>
                        <option value="demandScore">Điểm nhu cầu</option>
                        <option value="openJobPostingsCount">Số tin tuyển dụng</option>
                    </select>
                </label>
                {regionError && <p role="alert">Không tải được danh sách khu vực. {regionError} <button type="button" onClick={() => { setRegionCatalog(undefined); setRegionAttempt(value => value + 1); }}>Thử lại</button></p>}
                {occupationId && regionReady && !regionError && !regions.length && <p>Chưa có khu vực thống kê cho nghề này.</p>}
                {validRegion && historyError && <div className={styles.error} role="alert"><p>Không tải được lịch sử LMI. {historyError}</p><button type="button" className={styles.secondary} onClick={() => reloadHistory.current()}>Thử lại</button></div>}
                {occupationId && (!regionReady || (historyLoading && history?.key !== historyKey)) ? <p className={styles.loadingState} role="status">Đang tải lịch sử cho {selectedOccupation?.title || 'nghề đã chọn'}…</p> : validRegion && !historyError && <>
                    {resultCount ? <DemandChart points={filteredPoints} metric={metric} /> : <div className={styles.emptyState}><strong>{points.length ? 'Không có bản ghi phù hợp bộ lọc' : 'Chưa có dữ liệu lịch sử'}</strong><p>{points.length ? 'Thử khoảng thời gian hoặc khu vực khác.' : 'Chọn nghề khác hoặc nhập ảnh chụp LMI để xem chuỗi thời gian.'}</p></div>}
                    {resultCount > 0 && <div className={styles.tableWrap} tabIndex={0} role="region" aria-label="Bảng dữ liệu lịch sử nhu cầu"><table className={styles.table}><caption className={styles.tableCaption}>{resultCount} bản ghi · {selectedOccupation?.title || selectedOccupationLabel || 'Nghề đã chọn'} · {regionLabel(region)}</caption><thead><tr><th>Ngày thống kê</th><th>Khu vực</th><th>Điểm nhu cầu /100</th><th>Số tin tuyển dụng</th></tr></thead><tbody>{[...filteredPoints].reverse().map((point, index) => <tr key={`${point.snapshotDate}-${point.region}-${index}`}><td>{dateLabel(point.snapshotDate)}</td><td>{regionLabel(point.region)}</td><td>{point.demandScore === null ? 'Chưa có' : point.demandScore.toLocaleString('vi-VN')}</td><td>{point.openJobPostingsCount === null ? 'Chưa có' : point.openJobPostingsCount.toLocaleString('vi-VN')}</td></tr>)}</tbody></table></div>}
                </>}
            </section>

            <aside className={styles.contextRail} aria-label="Công cụ và giới hạn dữ liệu">
                <section aria-label="Tương tác gần đây"><article className={`${styles.metric} ${styles.activityMetric}`}><span className={styles.metricTop}><span className={styles.metricIcon} aria-hidden="true">◉</span><span className={styles.metricLabel}>Tài khoản tương tác gần đây</span></span><strong>{activeUsers === null ? (activityError ? 'Không tải được' : 'Đang tải…') : activeUsers.toLocaleString('vi-VN')}</strong><small>Trong 5 phút qua</small></article>{activityError && <p role="alert">{activeUsers === null ? 'Không tải được số tài khoản tương tác. ' : 'Số tài khoản tương tác đang hiển thị dữ liệu cũ. '}{activityError}</p>}</section>
                <section className={`${styles.panel} ${styles.contextPanel}`}><h2 className={styles.sectionTitle}>Công cụ quản trị</h2><div className={styles.shortcutList}>{sections.map(section => <Link key={section.to} to={section.to} className={`${styles.shortcut} ${styles[section.tone]}`}><span><strong>{section.title}</strong><small>{section.text}</small></span><span aria-hidden="true">↗</span></Link>)}<Link to="/admin/audit" className={styles.shortcut}><span><strong>Nhật ký hệ thống</strong><small>{'Xem thao tác quản trị'}</small></span><span aria-hidden="true">↗</span></Link></div></section>
                <section className={styles.panel}><div className={styles.sectionHeading}><h2 className={styles.sectionTitle}>Hoạt động quản trị gần đây</h2><Link className={styles.textButton} to="/admin/audit">Xem nhật ký</Link></div>{auditError && <p role="alert">{auditEvents ? 'Đang hiển thị dữ liệu cũ. ' : 'Không tải được nhật ký. '}{auditError}</p>}{auditEvents?.length ? <ul className={styles.auditPreview}>{auditEvents.slice(0,6).map(event=><li key={event.id}><strong>{actionLabel(event.actionCode)}</strong><span>{event.actorLabel} · {targetLabel(event.targetType)} {event.targetId ?? ''}</span><small>{new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short'}).format(new Date(event.occurredAt))}</small></li>)}</ul> : auditEvents ? <p className={styles.muted}>Chưa có nhật ký</p> : !auditError && <p role="status">Đang tải nhật ký…</p>}</section>
                <section className={`${styles.panel} ${styles.infoPanel}`}><span className={styles.eyebrow}>PHẠM VI DỮ LIỆU</span><h2 className={styles.sectionTitle}>Đọc đúng chỉ số</h2><ul><li>Điểm nhu cầu có thang 0–100.</li><li>Số tin tuyển dụng là số đếm riêng.</li><li>Thiếu dữ liệu được ghi là “Chưa có”, không đổi thành 0.</li></ul></section>
                <section className={`${styles.panel} ${styles.limitedPanel}`}><span className={styles.eyebrow}>TỔNG HỢP TOÀN DANH MỤC</span><h2 className={styles.sectionTitle}>Chưa có nguồn đồng nhất</h2><p>API hiện cung cấp lịch sử theo từng nghề. Xếp hạng nhu cầu cùng ngày chụp và phân bố danh mục cần endpoint tổng hợp riêng; không suy ra từ một trang kết quả.</p></section>
            </aside>
        </div>
    </div>;
}
