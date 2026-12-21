import { useEffect, useMemo, useRef, useState } from 'react';
import { formatDateTimeVi } from '../../utils/formatters';
import { Select } from '../../components/common/Select';
import { apiClient } from '../../api/client';
import { adminApi, adminError } from './adminApi';
import { regionLabel } from './marketLabels';
import DataPublicationPanel from './DataPublicationPanel';
import { AdminCombobox } from './AdminCombobox';
import styles from './Admin.module.css';
import { describeSyncCron, schedulerReadiness, syncDisabledReason } from './dataSyncReadiness';

type Provider = { name: string; enabled: boolean; priority: number; status: string; lastSuccess: string | null };
type Run = { id: number; provider: string; status: string; started_at: string; requested_by: string;
    finished_at?: string | null; inserted_count: number; duplicate_count: number; rejected_count: number; detail: string | null };
type Overview = { enabled: boolean; busy: boolean; cron: string; nextRun: string | null; providers: Provider[]; runs: Run[];
    schedule?: { enabled: boolean; expression: string } | null };
type Observation = { id: number; provider: string; kind: string; run_id: number; source_url: string;
    source_version: string; external_id: string; collected_at: string; observed_on: string | null;
    region: string | null; occupation_id: number | null; skill_id: number | null; payload: string;
    source_name: string | null; occupation_code: string | null; occupation_title: string | null;
    skill_code: string | null; skill_name: string | null; reviewed_at: string | null; reviewed_by: string | null; growth_rate_pct: number | null };

type Filters = { status: string; provider: string; kind: string; q: string };
type ObservationPage = { items: Observation[]; nextBefore: number | null };
type ObservationSummary = { total: number; pending: number; approved: number; rejected: number; published: number };
type OccupationSelection = { id: string; label: string };
const initialFilters: Filters = { status: 'PENDING', provider: '', kind: '', q: '' };
const endpoint = '/admin/data-sync';
const providers: Record<string, string> = { ONET: 'O*NET®', TECHJOBS: 'TechJobs.vn' };
const statuses: Record<string, string> = { DISABLED: 'Đã tắt', UNVERIFIED: 'Chưa có lượt chạy',
    RUNNING: 'Đang thu thập', SUCCESS: 'Thu thập thành công', FAILED: 'Lỗi · dữ liệu cũ vẫn được giữ',
    CANCEL_REQUESTED: 'Đang chờ hủy', CANCELLED: 'Đã hủy' };
const kinds: Record<string, string> = { OCCUPATION: 'Nghề', SKILL: 'Kỹ năng',
    OCCUPATION_SKILL: 'Quan hệ nghề và kỹ năng', SAMPLED_LMI: 'Mẫu tin tuyển dụng' };
const fields: Record<string, string> = { title: 'Tên gốc', description: 'Mô tả gốc', name: 'Tên gốc',
    importance: 'Mức quan trọng (1–5)', occupationCode: 'Mã nghề nguồn', skillCode: 'Mã kỹ năng nguồn',
    observationPeriod: 'Kỳ quan sát gốc', sourceTable: 'Bảng nguồn', attribution: 'Ghi công', license: 'Giấy phép',
    openJobPostingsCount: 'Số tin đang mở', coverage: 'Phạm vi mẫu', query: 'Truy vấn', city: 'Mã thành phố',
    sampled: 'Dữ liệu mẫu', demandScore: 'Điểm nhu cầu trong mẫu', growthRatePct: 'Tăng trưởng (%)',
    competitiveIndex: 'Chỉ số cạnh tranh', referenceCount: 'Số tin tham chiếu',
    observationWindowDays: 'Cửa sổ lấy mẫu (ngày)', titleAliases: 'Tên chức danh đối chiếu',
    providerResultCount: 'Tổng tin đã rà soát', matchedIdsDigest: 'Mã kiểm tra tập tin đã đếm' };
const time = (value: string | null) => formatDateTimeVi(value, 'Chưa có');
const number = new Intl.NumberFormat('vi-VN');
const runDuration = (run: Run) => {
    if (!run.finished_at) return run.status === 'RUNNING' ? 'Đang chạy' : 'Không có';
    const elapsed = Math.max(0, new Date(run.finished_at).getTime() - new Date(run.started_at).getTime());
    return elapsed < 60_000 ? `${Math.round(elapsed / 1000)} giây` : `${Math.floor(elapsed / 60_000)} phút ${Math.round((elapsed % 60_000) / 1000)} giây`;
};

function payloadOf(row: Observation): Record<string, unknown> {
    try { return JSON.parse(row.payload) as Record<string, unknown>; } catch { return {}; }
}

function ReviewForm({ row, submit, pending }: {
    row: Observation; pending: boolean;
    submit: (approved: boolean, occupationId?: number, skillId?: number) => void;
}) {
    const [occupationSelection, setOccupationSelection] = useState<OccupationSelection>(() => ({
        id: row.occupation_id?.toString() ?? '',
        label: row.occupation_id ? `ID ${row.occupation_id} · đang xác minh danh mục` : '',
    }));
    const occupationSelectionRef = useRef(occupationSelection);
    const occupationRequest = useRef(0);
    const mounted = useRef(true);
    const [skill, setSkill] = useState(row.skill_id?.toString() ?? '');
    const [occupationQuery, setOccupationQuery] = useState('');
    const [occupationPage, setOccupationPage] = useState(0);
    const [occupations, setOccupations] = useState<{ id: string; label: string }[]>([]);
    const [occupationHasNext, setOccupationHasNext] = useState(false);
    const [occupationLoading, setOccupationLoading] = useState(false);
    const [occupationError, setOccupationError] = useState('');
    const [occupationRetry, setOccupationRetry] = useState(0);
    const [skills, setSkills] = useState<{ id: string; label: string }[]>([]);
    const [skillLoading, setSkillLoading] = useState(false);
    const [skillError, setSkillError] = useState('');
    const [skillRetry, setSkillRetry] = useState(0);
    const [skillQuery, setSkillQuery] = useState('');
    const [skillPage, setSkillPage] = useState(0);
    const [formError, setFormError] = useState('');
    const needsOccupation = row.kind !== 'SKILL';
    const needsSkill = row.kind === 'SKILL' || row.kind === 'OCCUPATION_SKILL';
    const payload = payloadOf(row);
    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
            occupationRequest.current += 1;
        };
    }, []);
    useEffect(() => {
        if (row.occupation_id === null) {
            occupationRequest.current += 1;
            const cleared = { id: '', label: '' };
            occupationSelectionRef.current = cleared;
            setOccupationSelection(cleared);
            return;
        }
        const requestedId = String(row.occupation_id);
        if (occupationSelectionRef.current.id !== requestedId) {
            const pending = { id: requestedId, label: `ID ${requestedId} · đang xác minh danh mục` };
            occupationSelectionRef.current = pending;
            setOccupationSelection(pending);
        }
        const generation = ++occupationRequest.current;
        const controller = new AbortController();
        adminApi.occupationForEdit(row.occupation_id, controller.signal).then(value => {
            if (controller.signal.aborted || !mounted.current || occupationRequest.current !== generation ||
                occupationSelectionRef.current.id !== requestedId) return;
            const next = { id: requestedId, label: `${value.title} · ${value.code}` };
            occupationSelectionRef.current = next;
            setOccupationSelection(next);
        }).catch(error => {
            if (!controller.signal.aborted && mounted.current && occupationRequest.current === generation &&
                occupationSelectionRef.current.id === requestedId) setOccupationError(adminError(error));
        });
        return () => {
            controller.abort();
            if (occupationRequest.current === generation) occupationRequest.current += 1;
        };
    }, [row.id, row.occupation_id]);
    useEffect(() => {
        if (!needsOccupation) return;
        const controller = new AbortController();
        const timer = window.setTimeout(() => {
            setOccupationLoading(true); setOccupationError('');
            adminApi.occupations(occupationQuery, occupationPage, controller.signal).then(result => {
                if (controller.signal.aborted) return;
                setOccupations(result.content.map(item => ({ id: String(item.id), label: `${item.title} · ${item.code}` })));
                setOccupationHasNext(!result.last);
            }).catch(error => { if (!controller.signal.aborted) { setOccupations([]); setOccupationError(adminError(error)); } })
                .finally(() => { if (!controller.signal.aborted) setOccupationLoading(false); });
        }, 250);
        return () => { window.clearTimeout(timer); controller.abort(); };
    }, [needsOccupation, occupationQuery, occupationPage, occupationRetry]);
    useEffect(() => {
        if (!needsSkill) return;
        const controller = new AbortController();
        setSkillLoading(true); setSkillError('');
        adminApi.skills(controller.signal).then(result => {
            if (!controller.signal.aborted) setSkills(result.map(item => ({ id: String(item.id), label: `${item.name} · ${item.code}` })));
        }).catch(error => { if (!controller.signal.aborted) setSkillError(adminError(error)); })
            .finally(() => { if (!controller.signal.aborted) setSkillLoading(false); });
        return () => controller.abort();
    }, [needsSkill, skillRetry]);
    const skillFiltered = useMemo(() => {
        const q = skillQuery.trim().toLocaleLowerCase('vi-VN');
        const filtered = q ? skills.filter(item => item.label.toLocaleLowerCase('vi-VN').includes(q)) : skills;
        const start = skillPage * 10;
        return { items: filtered.slice(start, start + 10), hasNext: start + 10 < filtered.length };
    }, [skillPage, skillQuery, skills]);
    return <form onSubmit={event => {
        event.preventDefault();
        const occupationId = occupationSelectionRef.current.id;
        if ((needsOccupation && (!Number.isSafeInteger(Number(occupationId)) || Number(occupationId) < 1)) ||
            (needsSkill && (!Number.isSafeInteger(Number(skill)) || Number(skill) < 1))) {
            setFormError('Hãy chọn nghề và kỹ năng nội bộ hợp lệ từ danh sách.');
            return;
        }
        setFormError('');
        submit(true, needsOccupation ? Number(occupationId) : undefined, needsSkill ? Number(skill) : undefined);
    }}>
        {needsOccupation && <AdminCombobox label="Nghề nghiệp nội bộ" query={occupationQuery} selectedId={occupationSelection.id}
            selectedLabel={occupationSelection.label} showSelection={false} items={occupations} loading={occupationLoading} error={occupationError}
            page={occupationPage} hasNext={occupationHasNext} placeholder="Tìm theo tên hoặc mã nghề"
            listLabel="Nghề nghiệp nội bộ" loadingText="Đang tìm nghề…" emptyText="Không tìm thấy nghề phù hợp."
            onQuery={value => {
                setOccupationQuery(value); setOccupationPage(0);
                occupationRequest.current += 1;
                const cleared = { id: '', label: '' };
                occupationSelectionRef.current = cleared;
                setOccupationSelection(cleared);
            }} onPage={setOccupationPage}
            onRetry={() => setOccupationRetry(value => value + 1)} onSelect={item => {
                occupationRequest.current += 1;
                const next = { id: item.id, label: item.label };
                occupationSelectionRef.current = next;
                setOccupationSelection(next);
                setOccupationError('');
            }} />}
        {needsSkill && <AdminCombobox label="Kỹ năng nội bộ" query={skillQuery} selectedId={skill}
            selectedLabel={skills.find(item => item.id === skill)?.label ?? (skill ? `ID ${skill} · đang xác minh danh mục` : '')}
            showSelection={false} items={skillFiltered.items} loading={skillLoading} error={skillError}
            page={skillPage} hasNext={skillFiltered.hasNext} placeholder="Tìm theo tên hoặc mã kỹ năng"
            listLabel="Kỹ năng nội bộ" loadingText="Đang tải kỹ năng…" emptyText="Không tìm thấy kỹ năng phù hợp."
            onQuery={value => { setSkillQuery(value); setSkillPage(0); }} onPage={setSkillPage}
            onRetry={() => setSkillRetry(value => value + 1)} onSelect={item => setSkill(item.id)} />}
        <p className={styles.muted}>Mã nghề nguồn: {String(payload.occupationCode ?? '—')} · Mã kỹ năng nguồn: {String(payload.skillCode ?? '—')}</p>
        {formError && <p className={styles.error} role="alert">{formError}</p>}
        <div className={styles.actions}>
            <button className={styles.button} disabled={pending}>Duyệt dữ liệu nguồn</button>
            <button type="button" className={styles.secondary} disabled={pending} onClick={() => submit(false)}>Từ chối</button>
        </div>
    </form>;
}

export default function DataSyncPage() {
    const [overview, setOverview] = useState<Overview>();
    const [summary, setSummary] = useState<ObservationSummary>();
    const [summaryError, setSummaryError] = useState('');
    const [summaryRevision, refreshSummary] = useState(0);
    const [filters, setFilters] = useState(initialFilters);
    const { status } = filters;
    const [search, setSearch] = useState('');
    const [cursors, setCursors] = useState<(number | undefined)[]>([undefined]);
    const cursor = cursors[cursors.length - 1];
    const [page, setPage] = useState<ObservationPage>();
    const [listError, setListError] = useState('');
    const rows = page?.items;
    const listRequest = useRef<AbortController>();
    const mutationLock = useRef(false);
    const [version, refresh] = useState(0);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [selected, setSelected] = useState<number[]>([]);
    const [expandedRows, setExpandedRows] = useState<number[]>([]);
    const overviewBusy = overview?.busy;
    const mappingIsComplete = (row: Observation) => (row.kind === 'SKILL' || row.occupation_id !== null) &&
        (row.kind !== 'SKILL' && row.kind !== 'OCCUPATION_SKILL' || row.skill_id !== null);
    const selectedEligible = rows?.filter(row => selected.includes(row.id) && mappingIsComplete(row)).length ?? 0;
    const selectedIneligible = selected.length - selectedEligible;
    useEffect(() => {
        const controller = new AbortController();
        apiClient.get<Overview>(endpoint, { signal: controller.signal }).then(({ data }) => {
            if (!controller.signal.aborted) setOverview(data);
        }).catch(error => {
            if (!controller.signal.aborted) setError(adminError(error));
        });
        return () => controller.abort();
    }, [version]);
    useEffect(() => {
        const controller = new AbortController();
        apiClient.get<ObservationSummary>(endpoint + '/observations/summary', { signal: controller.signal }).then(({ data }) => {
            if (!controller.signal.aborted) { setSummary(data); setSummaryError(''); }
        }).catch(error => { if (!controller.signal.aborted) { setSummary(undefined); setSummaryError(adminError(error)); } });
        return () => controller.abort();
    }, [summaryRevision]);
    useEffect(() => {
        const controller = new AbortController();
        listRequest.current = controller;
        apiClient.get<ObservationPage>(endpoint + '/observations/page', {
            signal: controller.signal, params: { ...filters, before: cursor },
        }).then(({ data }) => {
            if (controller.signal.aborted) return;
            setPage(data);
            setListError('');
            const visibleIds = new Set(data.items.map(row => row.id));
            setSelected(current => current.every(id => visibleIds.has(id))
                ? current : current.filter(id => visibleIds.has(id)));
        }).catch(error => {
            if (controller.signal.aborted) return;
            setPage(undefined);
            setSelected([]);
            setListError(adminError(error));
        });
        return () => controller.abort();
    }, [filters, cursor, version]);
    useEffect(() => {
        if (!overviewBusy) return;
        const timer = window.setInterval(() => {
            if (!document.hidden) refresh(value => value + 1);
        }, 5000);
        return () => window.clearInterval(timer);
    }, [overviewBusy]);
    function clearList() {
        listRequest.current?.abort();
        setPage(undefined);
        setSelected([]);
        setListError('');
    }

    function applyFilters(next: Filters) {
        clearList();
        setCursors([undefined]);
        setFilters(next);
    }

    async function mutate(path: string, body: unknown, message: string) {
        if (mutationLock.current) return;
        mutationLock.current = true;
        setPending(true);
        setError('');
        setNotice('');
        try {
            await apiClient.post(endpoint + path, body);
            setNotice(message);
            if (path.startsWith('/observations/')) clearList();
            refresh(value => value + 1);
        } catch (error) { setError(adminError(error)); }
        finally { mutationLock.current = false; setPending(false); }
    }
    return <div className={styles.page}>
        <header className={`${styles.heading} ${styles.headingRow}`}><div><h1>Nguồn & đồng bộ dữ liệu</h1>
            <p>Kiểm tra nguồn, theo dõi các lượt thu thập và duyệt ánh xạ trước khi dùng dữ liệu.</p></div>
            <button type="button" className={styles.secondary} onClick={() => { setError(''); refresh(value => value + 1); }}>Làm mới</button>
        </header>
        {error && <p className={styles.error} role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <section className={styles.panel}>
            <h2>Tình trạng dữ liệu nguồn</h2>
            {summary && <div className={styles.syncSummaryGrid} aria-label="Tổng hợp toàn hệ thống">
                {([['Tổng quan sát', summary.total], ['Chờ duyệt', summary.pending], ['Đã duyệt', summary.approved],
                    ['Đã từ chối', summary.rejected], ['Đã từng xuất bản', summary.published]] as const).map(([label, value]) =>
                    <div className={styles.syncSummaryCard} key={label}><span>{label}</span><strong>{number.format(value)}</strong></div>)}
            </div>}
            {!summary && !summaryError && <p role="status">Đang tải số liệu toàn hệ thống…</p>}
            {summaryError && <div className={styles.error} role="alert"><p>Không tải được số liệu tổng hợp; đây không phải số 0.</p>
                <button type="button" className={styles.secondary} onClick={() => { setSummaryError(''); refreshSummary(value => value + 1); }}>Thử tải lại</button></div>}
            {summary && <p className={styles.muted}>Số liệu toàn hệ thống do máy chủ tổng hợp. Đã từng xuất bản gồm cả quan sát có lượt xuất bản đã hoàn tác; xem trạng thái xuất bản có hiệu lực trong lịch sử xuất bản. Xung đột chỉ được tính trong từng bản xem trước, không phải trạng thái lưu toàn cục.</p>}
        </section>
        <section className={styles.panel}>
            <h2>Nguồn dữ liệu</h2>
            {!overview && !error && <p role="status">Đang tải nguồn dữ liệu…</p>}
            {overview && <>
                <p>Công tắc đồng bộ máy chủ: <strong>{overview.enabled ? 'Đã bật' : 'Đang tắt'}</strong> · Nguồn khả dụng: {overview.providers.filter(provider => provider.enabled).length}/{overview.providers.length}</p>
                <p>Lịch đã lưu: {overview.schedule ? (overview.schedule.enabled ? 'Bật' : 'Tắt') : 'Chưa lưu trong Admin; dùng cấu hình máy chủ'} · <code>{overview.schedule?.expression ?? overview.cron}</code></p>
                <p>{describeSyncCron(overview.schedule?.expression ?? overview.cron)}</p>
                <p role="status">{schedulerReadiness(overview)}</p>
                {overview.nextRun && (overview.schedule?.enabled ?? overview.cron !== '-') && <p>Lần chạy dự kiến: {time(overview.nextRun)}</p>}
                <p>Trạng thái xử lý: {pending ? 'Đang gửi thao tác…' : overview.busy ? 'Máy chủ đang bận đồng bộ' : 'Không có lượt đồng bộ đang chạy theo máy chủ'}</p>
                <form className={styles.toolbar} key={JSON.stringify(overview.schedule ?? overview.cron)} onSubmit={event => {
                    event.preventDefault();
                    const form = new FormData(event.currentTarget);
                    void mutate('/schedule', { enabled: form.has('enabled'), expression: form.get('expression') },
                        'Đã lưu cấu hình lịch đồng bộ. Lưu lịch không bật công tắc tổng hoặc provider máy chủ; xem trạng thái có hiệu lực bên trên.');
                }}>
                    <label className={styles.field}>Lịch cron theo giờ Việt Nam
                        <input name="expression" required maxLength={120}
                            defaultValue={overview.schedule?.expression ?? (overview.cron === '-' ? '0 0 3 * * *' : overview.cron)} />
                    </label>
                    <label className={styles.checkboxLabel}><input type="checkbox" name="enabled"
                        className={styles.checkbox} defaultChecked={overview.schedule?.enabled ?? overview.cron !== '-'} />
                        Lưu yêu cầu bật lịch tự động</label>
                    <button className={styles.secondary} disabled={pending}>Lưu lịch</button>
                </form>
                <div className={styles.tableWrap} tabIndex={0} role="region" aria-label="Danh sách nguồn">
                    <table className={styles.table}><thead><tr><th>Nguồn</th><th>Ưu tiên</th><th>Trạng thái</th>
                        <th>Thu thập thành công gần nhất</th><th className={styles.actionsCell}>Thao tác</th></tr></thead>
                        <tbody>{overview.providers.map(provider => <tr key={provider.name}>
                            <td><strong>{providers[provider.name] ?? provider.name}</strong></td><td className={styles.num}>{provider.priority}</td>
                            <td><span className={styles.statusBadge} data-tone={provider.status === 'FAILED' ? 'danger' : provider.enabled ? undefined : 'neutral'}>{statuses[provider.status]}</span></td><td className={styles.nowrap}>{time(provider.lastSuccess)}</td>
                            <td className={styles.actionsCell}><button type="button" aria-describedby={`sync-disabled-${provider.name}`} title={syncDisabledReason(overview, provider, pending) || undefined} disabled={!!syncDisabledReason(overview, provider, pending)}
                                onClick={() => void mutate('/runs', { provider: provider.name }, 'Đã gửi yêu cầu đồng bộ ' + providers[provider.name])}>
                                {provider.status === 'FAILED' ? 'Thử lại' : 'Đồng bộ'}
                            </button><small id={`sync-disabled-${provider.name}`} style={{ whiteSpace: 'normal', maxWidth: 260 }}>{syncDisabledReason(overview, provider, pending)}</small></td>
                        </tr>)}</tbody></table>
                </div>
            </>}
        </section>
        <section className={styles.panel}>
            <h2>Lịch sử đồng bộ</h2>
            {!overview?.runs.length && <p>Chưa có lượt đồng bộ.</p>}
            {overview && overview.runs.length > 0 && <div className={styles.tableWrap} tabIndex={0} role="region" aria-label="Lịch sử đồng bộ">
                <table className={styles.table}><thead><tr><th>Lượt</th><th>Nguồn</th><th>Bắt đầu</th><th>Thời lượng</th><th>Người yêu cầu</th>
                    <th>Trạng thái</th><th className={styles.num}>Thêm</th><th className={styles.num}>Cập nhật</th><th className={styles.num}>Trùng</th><th className={styles.num}>Từ chối</th><th>Chi tiết</th></tr></thead>
                    <tbody>{overview.runs.map(run => <tr key={run.id}><td>{run.id}</td><td>{providers[run.provider]}</td>
                        <td className={styles.nowrap}>{time(run.started_at)}</td><td className={styles.nowrap}>{runDuration(run)}</td><td>{run.requested_by}</td>
                        <td><span className={styles.statusBadge} data-tone={run.status === 'FAILED' ? 'danger' : run.status === 'RUNNING' || run.status === 'CANCEL_REQUESTED' ? 'warning' : run.status === 'CANCELLED' ? 'neutral' : undefined}>{statuses[run.status] ?? run.status}</span></td>
                        <td className={styles.num}>{number.format(run.inserted_count)}</td><td className={styles.num} data-empty>—</td><td className={styles.num}>{number.format(run.duplicate_count)}</td><td className={styles.num} data-trend={run.rejected_count ? 'down' : undefined}>{number.format(run.rejected_count)}</td>
                        <td><div className={styles.rowActions} style={{ justifyContent: 'flex-start' }}>
                            <span className={styles.mutedCell}>{run.detail ?? '—'}</span>
                            {run.status === 'RUNNING' && <button type="button" data-tone="destructive"
                                disabled={pending} onClick={() => {
                                    if (window.confirm(`Hủy lượt đồng bộ ${run.id}?`))
                                        void mutate(`/runs/${run.id}/cancel`, {}, 'Đã gửi yêu cầu hủy lượt đồng bộ.');
                                }}>Hủy lượt {run.id}</button>}
                        </div></td></tr>)}</tbody></table>
            </div>}
        </section>
        <section className={styles.panel}>
            <h2>Dữ liệu nguồn</h2>
            <form className={styles.toolbar} onSubmit={event => {
                event.preventDefault();
                applyFilters({ ...filters, q: search.trim() });
            }}>
                <Select id="sync-provider" className={styles.field} label="Nguồn" disabled={pending} value={filters.provider}
                    onChange={value => applyFilters({ ...filters, provider: value })}
                    options={[{ value: '', label: 'Tất cả nguồn' }, ...Object.entries({ ...Object.fromEntries(overview?.providers.map(item => [item.name, item.name]) ?? []), ...providers })
                        .map(([code, name]) => ({ value: code, label: name }))]} />
                <Select id="sync-kind" className={styles.field} label="Loại dữ liệu" disabled={pending} value={filters.kind}
                    onChange={value => applyFilters({ ...filters, kind: value })}
                    options={[{ value: '', label: 'Tất cả loại' }, ...Object.entries(kinds).map(([code, name]) => ({ value: code, label: name }))]} />
                <Select id="sync-status" className={styles.field} label="Quyết định" disabled={pending} value={status}
                    onChange={value => applyFilters({ ...filters, status: value })}
                    options={[{ value: 'PENDING', label: 'Chờ duyệt' }, { value: 'APPROVED', label: 'Đã duyệt' }, { value: 'REJECTED', label: 'Đã từ chối' }]} />
                <label className={styles.field}>Mã định danh hoặc tên<input type="search" maxLength={120} placeholder="VD: 15-1252.00 hoặc Software"
                    value={search} onChange={event => setSearch(event.target.value)} disabled={pending} /></label>
                <button className={styles.button} disabled={pending}>Tìm kiếm</button>
                <button type="button" className={styles.secondary} disabled={pending} onClick={() => {
                    setSearch('');
                    applyFilters({ ...initialFilters });
                }}>Xóa bộ lọc</button>
            </form>
            {rows && <p className={styles.muted} aria-live="polite">Bản ghi trong trang: {number.format(rows.length)} · Đang chọn: {number.format(selected.length)} · Đủ ánh xạ: {number.format(selectedEligible)} · Thiếu ánh xạ: {number.format(selectedIneligible)}. Chỉ chọn sau khi kiểm tra ánh xạ nội bộ.</p>}
            {status === 'PENDING' && <button className={styles.secondary} disabled={pending || !selectedEligible || selectedIneligible > 0} onClick={() => {
                if (!window.confirm(`Xác nhận duyệt ${number.format(selectedEligible)} quan sát đã chọn có ánh xạ hợp lệ? Bản ghi chưa có mapping sẽ không được duyệt.`)) return;
                void mutate('/observations/bulk-approve', { ids: selected }, `Đã gửi yêu cầu duyệt ${number.format(selectedEligible)} quan sát đã chọn`);
            }}>Duyệt theo ánh xạ đã xác nhận ({number.format(selectedEligible)})</button>}
            {status === 'PENDING' && <button type="button" className={styles.secondary}
                disabled={pending || selected.length === 0} onClick={() => {
                    if (!window.confirm(`Từ chối ${number.format(selected.length)} quan sát đã chọn trong trang này?`)) return;
                    void mutate('/observations/bulk-reject', { ids: selected },
                        `Đã từ chối ${number.format(selected.length)} quan sát.`);
                }}>Từ chối đã chọn ({number.format(selected.length)})</button>}
            {listError && <div className={styles.error} role="alert">
                <p>{listError}</p><button type="button" className={styles.secondary} onClick={() => {
                    setListError(''); refresh(value => value + 1);
                }}>Thử tải lại dữ liệu nguồn</button>
            </div>}
            {!rows && !listError && <p role="status">Đang tải dữ liệu…</p>}
            {rows?.length === 0 && <p>Chưa có bản ghi phù hợp.</p>}
            {rows?.map(row => <details key={row.id} onToggle={event => {
                const isOpen = event.currentTarget.open;
                setExpandedRows(current => isOpen ? [...new Set([...current, row.id])] : current.filter(id => id !== row.id));
            }}>
                <summary className={styles.sourceSummary}>{providers[row.provider] ?? row.provider} · {kinds[row.kind] ?? row.kind} · {row.external_id}</summary>
                <p>Nguồn: {row.source_name || providers[row.provider] || row.provider} · Phiên bản: {row.source_version} · Bản ghi: {row.external_id}</p>
                <p>Trạng thái ánh xạ: {row.occupation_id !== null || row.skill_id !== null ? 'Có ánh xạ nội bộ đề xuất · cần người quản trị xác nhận' : 'Chưa ánh xạ nội bộ'}</p>
                {(row.occupation_id !== null || row.skill_id !== null) && <p>
                    Nghề nội bộ: {row.occupation_title ? `${row.occupation_title} · ${row.occupation_code}` : 'Chưa có'}
                    {row.occupation_id !== null && ` · ID ${row.occupation_id}`}
                    {' · '}Kỹ năng nội bộ: {row.skill_name ? `${row.skill_name} · ${row.skill_code}` : 'Chưa có'}
                    {row.skill_id !== null && ` · ID ${row.skill_id}`}
                </p>}
                {status !== 'REJECTED' && <label className={styles.checkboxLabel}><input type="checkbox" className={styles.checkbox}
                    disabled={pending || (status === 'APPROVED' && !mappingIsComplete(row))} checked={selected.includes(row.id)}
                    onChange={event => setSelected(current => event.target.checked ? [...current, row.id] : current.filter(id => id !== row.id))} />
                    {status === 'PENDING' ? ' Chọn quan sát ' + row.id : ' Xác nhận ánh xạ quan sát ' + row.id}</label>}
                {status !== 'REJECTED' && !mappingIsComplete(row) &&
                    <p className={styles.muted}>Chưa có đủ ánh xạ nội bộ; hãy mở bản ghi và chọn danh mục trước khi duyệt.</p>}
                <p>Lượt {row.run_id} · phiên bản {row.source_version} · thu thập {time(row.collected_at)}
                    {row.observed_on ? ' · ngày quan sát ' + row.observed_on.split('-').reverse().join('/') : ''}
                    {row.region ? ' · vùng ' + regionLabel(row.region) : ''}</p>
                <p><a href={row.source_url} target="_blank" rel="noreferrer">Xem nguồn gốc</a></p>
                <dl>{Object.entries(payloadOf(row))
                    .filter(([key]) => key !== 'growthRatePct' || row.growth_rate_pct === null).map(([key, value]) =>
                    <div key={key}><dt>{fields[key] ?? key}</dt><dd>{value === null ? 'Chưa có' :
                        typeof value === 'boolean' ? value ? 'Có' : 'Không' : String(value)}</dd></div>)}</dl>
                {row.growth_rate_pct !== null && <p>Tăng trưởng so với mẫu đã duyệt ngày trước · {row.growth_rate_pct.toLocaleString('vi-VN')}%</p>}
                {status === 'PENDING' && expandedRows.includes(row.id) && <ReviewForm row={row} pending={pending} submit={(approved, occupationId, skillId) => {
                    void mutate('/observations/' + row.id + '/review', { approved, occupationId, skillId },
                        approved ? 'Đã duyệt bản ghi ' + row.id : 'Đã từ chối bản ghi ' + row.id);
                }} />}
                {status !== 'PENDING' && <p>{status === 'APPROVED' ? 'Đã duyệt' : 'Đã từ chối'} · {row.reviewed_by} · {time(row.reviewed_at)}</p>}
            </details>)}
            <div className={styles.actions}>
                <span className={styles.muted} aria-live="polite">Trang {cursors.length}{selected.length > 0 && ' · Đã chọn ' + selected.length}</span>
                {cursors.length > 1 && <button type="button" className={styles.secondary} disabled={pending} onClick={() => {
                    clearList(); setCursors(current => current.slice(0, -1));
                }}>Trang trước</button>}
                {page?.nextBefore != null && <button type="button" className={styles.secondary} disabled={pending} onClick={() => {
                    clearList(); setCursors(current => [...current, page.nextBefore ?? undefined]);
                }}>Trang tiếp</button>}
            </div>
        </section>
        <DataPublicationPanel ids={selected} open={status === 'APPROVED'} onPublicationSuccess={() => refreshSummary(value => value + 1)} />
    </div>;
}
