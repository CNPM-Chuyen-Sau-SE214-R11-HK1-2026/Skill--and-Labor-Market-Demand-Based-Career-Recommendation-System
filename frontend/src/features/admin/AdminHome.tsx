import { AdminCombobox } from './AdminCombobox';
import { canLoadRegionalHistory } from './adminReadScope';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi, adminError } from './adminApi';
import type { AuditEvent } from './adminApi';
import { useAuth } from '../../hooks/useAuth';
import { AuditFeed } from './AuditPresentation';
import { useAdminPreferences } from './AdminPreferencesContext';
import { AdminInsights } from './AdminInsights';
import { regionLabel } from './marketLabels';
import type { Stats } from './model';
import type { OccupationMarketPoint, OccupationSummary } from '../occupations/types/occupation.types';
import { getOccupationLmiHistory } from '../occupations/services/occupationService';
import styles from './Admin.module.css';
import { AdminLmiHistory } from './AdminLmiHistory';
import { day, metricLabels as historyMetricLabels, timestamp } from './lmiAnalytics';
import type { HistoryMetric } from './lmiAnalytics';

const metrics: [keyof Stats, string, string][] = [
    ['totalUsers', 'Tài khoản', '♙'], ['totalProfiles', 'Hồ sơ ứng viên', '▣'],
    ['totalOccupations', 'Nghề nghiệp', '⌘'], ['totalSkills', 'Kỹ năng', '◇'],
    ['totalLmiRecords', 'Bản ghi thị trường', '▥'], ['totalRecommendationLogs', 'Kết quả gợi ý đã lưu', '↗'],
];
const sections = [
    { to: '/admin/taxonomy', title: 'Danh mục nghề & kỹ năng', text: 'Quản lý danh mục chuẩn và kỹ năng theo nghề.', tone: 'lavender' },
    { to: '/admin/lmi', title: 'Dữ liệu thị trường', text: 'Tra cứu, nhập và xem lịch sử dữ liệu LMI.', tone: 'mint' },
    { to: '/admin/users', title: 'Người dùng & quyền', text: 'Tra cứu tài khoản, trạng thái và vai trò.', tone: 'yellow' },
];
export default function AdminHome() {
    const { user } = useAuth();
    const [stats, setStats] = useState<Stats | null>(null);
    const [statsLoading, setStatsLoading] = useState(true);
    const statsRef = useRef<Stats | null>(null);
    const [occupations, setOccupations] = useState<OccupationSummary[]>([]);
    const [occupationError, setOccupationError] = useState('');
    const [occupationAttempt, setOccupationAttempt] = useState(0);
    const [occupationLoading, setOccupationLoading] = useState(true);
    const [occupationId, setOccupationId] = useState('');
    const [region, setRegion] = useState('');
    const [history, setHistory] = useState<{ key: string; points: OccupationMarketPoint[] }>();
    const historyKey = JSON.stringify([occupationId, region]);
    const points = history?.key === historyKey ? history.points : [];
    const [historyFailure, setHistoryFailure] = useState<{ key: string; message: string }>();
    const historyError = historyFailure?.key === historyKey ? historyFailure.message : '';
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
    const [metric, setMetric] = useState<HistoryMetric>("demandScore");
    const [chartMode, setChartMode] = useState<'line' | 'bar'>('line');
    const [period, setPeriod] = useState('12');
    const [customStart, setCustomStart] = useState('');
    const [customEnd, setCustomEnd] = useState('');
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
            setHistoryLoading(true);
            setHistoryFailure(undefined);
            try {
                const data = await getOccupationLmiHistory(Number(occupationId), controller.signal, region);
                if (!controller.signal.aborted) {
                    setHistory({ key: historyKey, points: [...data].sort((a, b) => a.snapshotDate.localeCompare(b.snapshotDate)) });
                }
            } catch (error) {
                if (!controller.signal.aborted) setHistoryFailure({ key: historyKey, message: adminError(error) });
            } finally {
                pending = false;
                if (!controller.signal.aborted) setHistoryLoading(false);
            }
        };
        reloadHistory.current = load;
        setHistoryLoading(false);
        if (document.visibilityState === 'visible') setHistoryLoading(true);
        void load();
        return () => {
            reloadHistory.current = () => {};
            controller.abort();
        };
    }, [occupationId, region, historyKey, validRegion]);

    const today = timestamp(new Date().toISOString().slice(0, 10));
    const first = new Date(today);
    if (period !== 'all' && period !== 'custom') {
        first.setUTCDate(1);
        first.setUTCMonth(first.getUTCMonth() - Number(period) + 1);
    }
    const range = period === 'custom' ? { start: timestamp(customStart), end: timestamp(customEnd) }
        : period === 'all' ? { start: points.length ? timestamp(points[0].snapshotDate) : today - day,
            end: points.length ? timestamp(points[points.length - 1].snapshotDate) : today }
        : { start: first.getTime(), end: today };
    const validRange = Number.isFinite(range.start) && Number.isFinite(range.end) && range.end >= range.start;
    const selectedOccupation = occupations.find(item => String(item.id) === occupationId);
    const regions = regionOptions;
    const occupationName = selectedOccupation?.title || selectedOccupationLabel;

    const { preferences: { refreshSeconds } } = useAdminPreferences();
    const refreshVisible = async () => {
        if((refreshLock.current && !refreshController.current?.signal.aborted) || document.visibilityState!=='visible') return;
        refreshLock.current = true;
        if (!statsRef.current) setStatsLoading(true);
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
                read(adminApi.stats(controller.signal), value => { statsRef.current = value; setStats(value); setLastUpdated(new Date()); setStatsLoading(false); }, error => { setRefreshError(error); setStatsLoading(false); }),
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
    useEffect(() => {
        if (document.visibilityState === 'visible') void refreshVisible();
        else setStatsLoading(false);
        return () => refreshController.current?.abort();
    }, []);

    useEffect(() => {
        const refresh = () => {
            if (document.visibilityState !== 'visible') return;
            void refreshVisible();
            void reloadHistory.current();
        };
        document.addEventListener('visibilitychange', refresh);
        const id = refreshSeconds ? window.setInterval(refresh, refreshSeconds * 1000) : undefined;
        return () => {
            if (id !== undefined) window.clearInterval(id);
            document.removeEventListener('visibilitychange', refresh);
        };
    }, [refreshSeconds]);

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
            <p className={styles.muted}>Phạm vi toàn hệ thống · {stats?.totalSavedOccupations === undefined
                ? 'Chưa có số liệu nghề đã lưu' : `${stats.totalSavedOccupations.toLocaleString('vi-VN')} lượt lưu nghề hiện có`}</p>
            <div className={styles.metricGrid}>{metrics.map(([key, label, icon], index) => <article key={key} className={`${styles.metric} ${styles[`metricTone${index + 1}`]}`}>
                    <span className={styles.metricTop}><span className={styles.metricIcon} aria-hidden="true">{icon}</span><span className={styles.metricLabel}>{label}</span></span><strong>{stats?.[key]?.toLocaleString('vi-VN') ?? (statsLoading ? <span role="status" className={styles.loadingText}>Đang tải…</span> : 'Chưa có dữ liệu')}</strong>
                </article>)}</div>

        </section>

        <div className={styles.workspaceGrid}>
            <section className={styles.panel} aria-labelledby="lmi-heading">
                <div className={styles.sectionHeading}><div><span className={styles.eyebrow}>THỊ TRƯỜNG LAO ĐỘNG</span><h2 id="lmi-heading" className={styles.sectionTitle}>Lịch sử nhu cầu</h2><p className={styles.muted}>Theo dõi điểm nhu cầu theo thời gian cho một nghề.</p></div><Link className={styles.textButton} to="/admin/lmi?tab=import">Nhập dữ liệu <span aria-hidden="true">→</span></Link></div>
                <div className={styles.filterBar}>
                    <AdminCombobox label="Tìm và chọn nghề" selectedId={occupationId} selectedLabel={selectedOccupationLabel} showSelection={false}
                        query={occupationQuery} items={occupations.map(item => ({ id: String(item.id), label: `${item.title} · ${item.code}` }))}
                        loading={occupationLoading} error={occupationError} page={occupationPage} hasNext={(occupationPage + 1) * 10 < occupationTotal}
                        onQuery={value => { setOccupationLoading(true); setOccupationError(''); setOccupationQuery(value); setOccupationPage(0); }}
                        onPage={page => { setOccupationLoading(true); setOccupationPage(page); }}
                        onRetry={() => { setOccupationLoading(true); setOccupationAttempt(value => value + 1); }}
                        onSelect={item => { setOccupationId(item.id); setSelectedOccupationLabel(item.label); }} />
                    <label className={styles.field}>Khu vực<select value={region} onChange={event => setRegion(event.target.value)}><option value="" disabled>Chọn khu vực</option>{regions.map(value => <option key={value} value={value}>{regionLabel(value)}</option>)}</select></label>
                    <label className={styles.field}>Khoảng thời gian<select value={period} onChange={event => setPeriod(event.target.value)}><option value="3">3 tháng</option><option value="6">6 tháng</option><option value="12">12 tháng</option><option value="24">24 tháng</option><option value="all">Toàn bộ</option><option value="custom">Tùy chỉnh</option></select></label>
                </div>
                {period === 'custom' && <div className={styles.historyControls}>
                    <label className={styles.field}>Từ ngày<input type="date" value={customStart} onChange={event => setCustomStart(event.target.value)} /></label>
                    <label className={styles.field}>Đến ngày<input type="date" value={customEnd} onChange={event => setCustomEnd(event.target.value)} /></label>
                </div>}
                <div className={styles.historyContext} aria-live="polite"><strong>{occupationName || 'Chưa chọn nghề'}</strong><span>{selectedOccupation?.code || ''}</span><span>{region ? regionLabel(region) : 'Chưa chọn khu vực'}</span></div>
                <div className={styles.historyControls}>
                    <label className={styles.field}>Chỉ số<select value={metric} onChange={event => setMetric(event.target.value as HistoryMetric)}>{Object.entries(historyMetricLabels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                    <div className={styles.field}><span>Kiểu biểu đồ</span><div className={styles.chartModes}><button type="button" aria-pressed={chartMode==='line'} onClick={()=>setChartMode('line')}>Đường</button><button type="button" aria-pressed={chartMode==='bar'} onClick={()=>setChartMode('bar')}>Cột</button></div></div>
                </div>
                {regionError && <p role="alert">Không tải được danh sách khu vực. {regionError} <button type="button" onClick={() => { setRegionCatalog(undefined); setRegionAttempt(value => value + 1); }}>Thử lại</button></p>}
                {occupationId && regionReady && !regionError && !regions.length && <p>Chưa có khu vực thống kê cho nghề này.</p>}
                {validRegion && historyError && <div className={styles.error} role="alert"><p>Không tải được lịch sử LMI. {historyError} {history?.key === historyKey && 'Đang hiển thị lần tải thành công gần nhất.'}</p><button type="button" className={styles.secondary} onClick={() => reloadHistory.current()}>Thử lại</button></div>}
                {occupationId && (!regionReady || (validRegion && !historyError && history?.key !== historyKey)) ? <p className={styles.loadingState} role="status">Đang tải lịch sử cho {selectedOccupation?.title || 'nghề đã chọn'}…</p> : validRegion && history?.key === historyKey && <>
                    {historyLoading && <p role="status">Đang làm mới lịch sử…</p>}
                    {validRange ? <AdminLmiHistory key={historyKey} points={points} occupation={selectedOccupationLabel || occupationName}
                        occupationId={occupationId} region={region} regions={regions} metric={metric}
                        bars={chartMode === 'bar'} range={range} bounded={period !== 'all'} />
                        : <p role="status">Chọn ngày bắt đầu và kết thúc hợp lệ.</p>}
                </>}
            </section>

            <aside className={styles.contextRail} aria-label="Công cụ và giới hạn dữ liệu">
                <section aria-label="Tương tác gần đây"><article className={`${styles.metric} ${styles.activityMetric}`}><span className={styles.metricTop}><span className={styles.metricIcon} aria-hidden="true">◉</span><span className={styles.metricLabel}>Tài khoản tương tác gần đây</span></span><strong>{activeUsers === null ? (activityError ? 'Không tải được' : 'Đang tải…') : activeUsers.toLocaleString('vi-VN')}</strong><small>Trong 5 phút qua</small></article>{activityError && <p role="alert">{activeUsers === null ? 'Không tải được số tài khoản tương tác. ' : 'Số tài khoản tương tác đang hiển thị dữ liệu cũ. '}{activityError}</p>}</section>
                <section className={`${styles.panel} ${styles.contextPanel}`}><h2 className={styles.sectionTitle}>Công cụ quản trị</h2><div className={styles.shortcutList}>{sections.map(section => <Link key={section.to} to={section.to} className={`${styles.shortcut} ${styles[section.tone]}`}><span><strong>{section.title}</strong><small>{section.text}</small></span><span aria-hidden="true">↗</span></Link>)}<Link to="/admin/audit" className={styles.shortcut}><span><strong>Nhật ký hệ thống</strong><small>{'Xem thao tác quản trị'}</small></span><span aria-hidden="true">↗</span></Link></div></section>
                <section className={styles.panel}><div className={styles.sectionHeading}><h2 className={styles.sectionTitle}>Hoạt động quản trị gần đây</h2><Link className={styles.textButton} to="/admin/audit">Xem nhật ký</Link></div>{auditError && <p role="alert">{auditEvents ? 'Đang hiển thị dữ liệu cũ. ' : 'Không tải được nhật ký. '}{auditError}</p>}{auditEvents?.length ? <AuditFeed events={auditEvents} /> : auditEvents ? <p className={styles.muted}>Chưa có nhật ký</p> : !auditError && <p role="status">Đang tải nhật ký…</p>}</section>
                <section className={`${styles.panel} ${styles.infoPanel}`}><span className={styles.eyebrow}>PHẠM VI DỮ LIỆU</span><h2 className={styles.sectionTitle}>Đọc đúng chỉ số</h2><ul><li>Điểm nhu cầu có thang 0–100.</li><li>Số tin tuyển dụng là số đếm riêng.</li><li>Thiếu dữ liệu được ghi là “Chưa có”, không đổi thành 0.</li></ul></section>
            </aside>
        </div>
        <AdminInsights />
    </div>;
}
