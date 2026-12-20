import { useEffect, useState } from 'react';
import { formatDateTimeVi } from '../../utils/formatters';
import { Select } from '../../components/common/Select';
import { apiClient } from '../../api/client';
import { adminError } from './adminApi';
import { regionLabel } from './marketLabels';
import DataPublicationPanel from './DataPublicationPanel';
import styles from './Admin.module.css';

type Provider = { name: string; enabled: boolean; priority: number; status: string; lastSuccess: string | null };
type Run = { id: number; provider: string; status: string; started_at: string; requested_by: string;
    inserted_count: number; duplicate_count: number; rejected_count: number; detail: string | null };
type Overview = { enabled: boolean; busy: boolean; cron: string; nextRun: string | null; providers: Provider[]; runs: Run[] };
type Observation = { id: number; provider: string; kind: string; run_id: number; source_url: string;
    source_version: string; external_id: string; collected_at: string; observed_on: string | null;
    region: string | null; occupation_id: number | null; skill_id: number | null; payload: string;
    reviewed_at: string | null; reviewed_by: string | null; growth_rate_pct: number | null };

const endpoint = '/admin/data-sync';
const providers: Record<string, string> = { ONET: 'O*NET®', TECHJOBS: 'TechJobs.vn' };
const statuses: Record<string, string> = { DISABLED: 'Đã tắt', UNVERIFIED: 'Chưa có lượt chạy',
    RUNNING: 'Đang thu thập', SUCCESS: 'Thu thập thành công', FAILED: 'Lỗi · dữ liệu cũ vẫn được giữ' };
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

function ReviewForm({ row, submit, pending }: {
    row: Observation; pending: boolean;
    submit: (approved: boolean, occupationId?: number, skillId?: number) => void;
}) {
    const [occupation, setOccupation] = useState(row.occupation_id?.toString() ?? '');
    const [skill, setSkill] = useState(row.skill_id?.toString() ?? '');
    const needsOccupation = row.kind !== 'SKILL';
    const needsSkill = row.kind === 'SKILL' || row.kind === 'OCCUPATION_SKILL';
    return <form onSubmit={event => {
        event.preventDefault();
        submit(true, needsOccupation ? Number(occupation) : undefined, needsSkill ? Number(skill) : undefined);
    }}>
        {needsOccupation && <label className={styles.field}>ID nghề nội bộ<input required type="number" min="1" step="1"
            readOnly={row.kind === 'SAMPLED_LMI'} value={occupation} onChange={event => setOccupation(event.target.value)} /></label>}
        {needsSkill && <label className={styles.field}>ID kỹ năng nội bộ<input required type="number" min="1" step="1"
            value={skill} onChange={event => setSkill(event.target.value)} /></label>}
        <div className={styles.actions}>
            <button className={styles.button} disabled={pending}>Duyệt dữ liệu nguồn</button>
            <button type="button" className={styles.secondary} disabled={pending} onClick={() => submit(false)}>Từ chối</button>
        </div>
    </form>;
}

export default function DataSyncPage() {
    const [overview, setOverview] = useState<Overview>();
    const [rows, setRows] = useState<Observation[]>();
    const [status, setStatus] = useState('PENDING');
    const [cursor, setCursor] = useState<number>();
    const [version, refresh] = useState(0);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [selected, setSelected] = useState<number[]>([]);
    const overviewBusy = overview?.busy;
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
        apiClient.get<Observation[]>(endpoint + '/observations', {
            signal: controller.signal, params: { status, before: cursor },
        }).then(({ data }) => {
            if (!controller.signal.aborted) setRows(data);
        }).catch(error => {
            if (!controller.signal.aborted) setError(adminError(error));
        });
        return () => controller.abort();
    }, [status, cursor, version]);
    useEffect(() => {
        if (!overviewBusy) return;
        const timer = window.setInterval(() => {
            if (!document.hidden) refresh(value => value + 1);
        }, 5000);
        return () => window.clearInterval(timer);
    }, [overviewBusy]);
    async function mutate(path: string, body: unknown, message: string) {
        setPending(true);
        setError('');
        setNotice('');
        try {
            await apiClient.post(endpoint + path, body);
            setNotice(message);
            refresh(value => value + 1);
        } catch (error) { setError(adminError(error)); }
        finally { setPending(false); }
    }
    return <div className={styles.page}>
        <header className={`${styles.heading} ${styles.headingRow}`}><div><h1>Nguồn & đồng bộ dữ liệu</h1>
            <p>Kiểm tra nguồn, theo dõi các lượt thu thập và duyệt ánh xạ trước khi dùng dữ liệu.</p></div>
            <button type="button" className={styles.secondary} onClick={() => { setError(''); refresh(value => value + 1); }}>Làm mới</button>
        </header>
        {error && <p className={styles.error} role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <section className={styles.panel}>
            <h2>Nguồn dữ liệu</h2>
            {!overview && !error && <p role="status">Đang tải nguồn dữ liệu…</p>}
            {overview && <>
                <p>Lịch tự động · {overview.nextRun ? time(overview.nextRun) + ' (lịch ' + overview.cron + ')' : 'Đã tắt hoặc chưa cấu hình'}</p>
                <div className={styles.tableWrap} tabIndex={0} role="region" aria-label="Danh sách nguồn">
                    <table className={styles.table}><thead><tr><th>Nguồn</th><th>Ưu tiên</th><th>Trạng thái</th>
                        <th>Thu thập thành công gần nhất</th><th className={styles.actionsCell}>Thao tác</th></tr></thead>
                        <tbody>{overview.providers.map(provider => <tr key={provider.name}>
                            <td><strong>{providers[provider.name] ?? provider.name}</strong></td><td className={styles.num}>{provider.priority}</td>
                            <td><span className={styles.statusBadge} data-tone={provider.status === 'FAILED' ? 'danger' : provider.enabled ? undefined : 'neutral'}>{statuses[provider.status]}</span></td><td className={styles.nowrap}>{time(provider.lastSuccess)}</td>
                            <td className={styles.actionsCell}><button type="button" title={!provider.enabled ? 'Nguồn đang tắt trong cấu hình máy chủ' : undefined} disabled={pending || overview.busy || !provider.enabled}
                                onClick={() => void mutate('/runs', { provider: provider.name }, 'Đã gửi yêu cầu đồng bộ ' + providers[provider.name])}>
                                {provider.status === 'FAILED' ? 'Thử lại' : 'Đồng bộ'}
                            </button></td>
                        </tr>)}</tbody></table>
                </div>
            </>}
        </section>
        <section className={styles.panel}>
            <h2>Lịch sử đồng bộ</h2>
            {!overview?.runs.length && <p>Chưa có lượt đồng bộ.</p>}
            {overview && overview.runs.length > 0 && <div className={styles.tableWrap} tabIndex={0} role="region" aria-label="Lịch sử đồng bộ">
                <table className={styles.table}><thead><tr><th>Lượt</th><th>Nguồn</th><th>Bắt đầu</th><th>Người yêu cầu</th>
                    <th>Trạng thái</th><th className={styles.num}>Thêm</th><th className={styles.num}>Cập nhật</th><th className={styles.num}>Trùng</th><th className={styles.num}>Từ chối</th><th>Chi tiết</th></tr></thead>
                    <tbody>{overview.runs.map(run => <tr key={run.id}><td>{run.id}</td><td>{providers[run.provider]}</td>
                        <td className={styles.nowrap}>{time(run.started_at)}</td><td>{run.requested_by}</td><td><span className={styles.statusBadge} data-tone={run.status === 'FAILED' ? 'danger' : run.status === 'RUNNING' ? 'warning' : undefined}>{statuses[run.status]}</span></td>
                        <td className={styles.num}>{run.inserted_count}</td><td className={styles.num}>0</td><td className={styles.num}>{run.duplicate_count}</td><td className={styles.num} data-trend={run.rejected_count ? 'down' : undefined}>{run.rejected_count}</td>
                        <td>{run.detail ?? '—'}</td></tr>)}</tbody></table>
            </div>}
        </section>
        <section className={styles.panel}>
            <h2>Dữ liệu nguồn</h2>
            <Select className={styles.field} label="Quyết định" value={status} onChange={value => {
                setRows(undefined); setCursor(undefined); setSelected([]); setStatus(value);
            }} options={[{ value: 'PENDING', label: 'Chờ duyệt' }, { value: 'APPROVED', label: 'Đã duyệt' }, { value: 'REJECTED', label: 'Đã từ chối' }]} />
            <p>Kiểm tra ID nội bộ trong danh mục nghề và kỹ năng. Duyệt sẽ lưu ánh xạ vào dữ liệu nguồn để tra cứu.</p>
            {status === 'PENDING' && <button className={styles.secondary} disabled={pending || !selected.length} onClick={() => {
                void mutate('/observations/bulk-approve', { ids: selected }, 'Đã duyệt lô theo ánh xạ đã xác nhận');
                setSelected([]);
            }}>Duyệt theo ánh xạ đã xác nhận ({selected.length})</button>}
            {!rows && !error && <p role="status">Đang tải dữ liệu…</p>}
            {rows?.length === 0 && <p>Chưa có bản ghi phù hợp.</p>}
            {rows?.map(row => <details key={row.id}>
                <summary>{providers[row.provider]} · {kinds[row.kind]} · {row.external_id}</summary>
                {status !== 'REJECTED' && <label><input type="checkbox" checked={selected.includes(row.id)}
                    onChange={event => setSelected(current => event.target.checked ? [...current, row.id] : current.filter(id => id !== row.id))} />
                    {' Chọn quan sát ' + row.id}</label>}
                <p>Lượt {row.run_id} · phiên bản {row.source_version} · thu thập {time(row.collected_at)}
                    {row.observed_on ? ' · ngày quan sát ' + row.observed_on.split('-').reverse().join('/') : ''}
                    {row.region ? ' · vùng ' + regionLabel(row.region) : ''}</p>
                <p><a href={row.source_url} target="_blank" rel="noreferrer">Xem nguồn gốc</a></p>
                <dl>{Object.entries(JSON.parse(row.payload) as Record<string, unknown>)
                    .filter(([key]) => key !== 'growthRatePct' || row.growth_rate_pct === null).map(([key, value]) =>
                    <div key={key}><dt>{fields[key] ?? key}</dt><dd>{value === null ? 'Chưa có' :
                        typeof value === 'boolean' ? value ? 'Có' : 'Không' : String(value)}</dd></div>)}</dl>
                {row.growth_rate_pct !== null && <p>Tăng trưởng so với mẫu đã duyệt ngày trước · {row.growth_rate_pct.toLocaleString('vi-VN')}%</p>}
                {status === 'PENDING' ? <ReviewForm row={row} pending={pending} submit={(approved, occupationId, skillId) => {
                    void mutate('/observations/' + row.id + '/review', { approved, occupationId, skillId },
                        approved ? 'Đã duyệt bản ghi ' + row.id : 'Đã từ chối bản ghi ' + row.id);
                }} /> : <p>{row.reviewed_by} · {time(row.reviewed_at)} · ID nghề {row.occupation_id ?? '—'}
                    {' · ID kỹ năng ' + (row.skill_id ?? '—')}</p>}
            </details>)}
            <div className={styles.actions}>
                {cursor && <button className={styles.secondary} onClick={() => { setRows(undefined); setSelected([]); setCursor(undefined); }}>Về trang đầu</button>}
                {rows?.length === 50 && <button className={styles.secondary} onClick={() => {
                    setCursor(rows[rows.length - 1].id); setRows(undefined); setSelected([]);
                }}>Trang tiếp</button>}
            </div>
        </section>
        <DataPublicationPanel ids={selected} open={status === 'APPROVED'} />
    </div>;
}
