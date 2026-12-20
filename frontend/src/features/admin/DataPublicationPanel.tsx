import { useEffect, useState } from 'react';
import { apiClient } from '../../api/client';
import { adminError } from './adminApi';
import { regionLabel, snapshotLabel } from './marketLabels';
import styles from './Admin.module.css';

const root = '/admin/data-sync/publications';
const labels: Record<string, string> = {
    INSERTED: 'Thêm mới', UPDATED: 'Cập nhật', UNCHANGED: 'Giữ nguyên',
    CONFLICT: 'Xung đột', REJECTED: 'Từ chối',
};
const number = new Intl.NumberFormat('vi-VN');
const time = (value: string) => new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
}).format(new Date(value));
type Preview = { enabled: boolean; token: string; inserted: number; updated: number; unchanged: number;
    conflicting: number; rejected: number; items: { id: number; externalId: string; provider: string;
        version: string; outcome: string; reason: string; target: string; value: number | null }[] };
type Published = { id: number; evidence: string; actor_label: string; published_at: string;
    rolled_back_at: string | null; item_count: number; source_stale: boolean };
type Source = { observation_id: number; provider: string; external_id: string; source_version: string;
    source_url: string; target_id: number; region: string | null; observed_on: string | null;
    previous_publication_id: number | null };

function Provenance({ id }: { id: number }) {
    const [items, setItems] = useState<Source[]>();
    const [error, setError] = useState('');
    useEffect(() => {
        const controller = new AbortController();
        apiClient.get<Source[]>(root + '/' + id + '/items', { signal: controller.signal }).then(({ data }) => {
            if (!controller.signal.aborted) setItems(data);
        }).catch(error => {
            if (!controller.signal.aborted) setError(adminError(error));
        });
        return () => controller.abort();
    }, [id]);
    if (error) return <p role="alert">{error}</p>;
    if (!items) return <p role="status">Đang tải nguồn gốc…</p>;
    return <ul>{items.map(item => <li key={item.observation_id}>
        <a href={item.source_url} target="_blank" rel="noreferrer">{item.provider} · {item.external_id}</a>
        {' · phiên bản ' + item.source_version + ' · ID đích ' + item.target_id}
        {item.region && ' · ' + regionLabel(item.region)}
        {item.observed_on && ' · ' + snapshotLabel(item.observed_on)}
        {item.previous_publication_id && ' · Cập nhật từ lượt ' + item.previous_publication_id}
    </li>)}</ul>;
}

export default function DataPublicationPanel({ ids, open, onPublicationSuccess }: {
    ids: number[]; open: boolean; onPublicationSuccess: () => void;
}) {
    const [result, setResult] = useState<{ ids: number[]; preview: Preview }>();
    const [history, setHistory] = useState<Published[]>();
    const [revision, refresh] = useState(0);
    const [expanded, setExpanded] = useState<number>();
    const [rollback, setRollback] = useState<number>();
    const [evidence, setEvidence] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const preview = result?.ids === ids && open ? result.preview : undefined;

    useEffect(() => {
        const controller = new AbortController();
        apiClient.get<Published[]>(root, { signal: controller.signal }).then(({ data }) => {
            if (!controller.signal.aborted) setHistory(data);
        }).catch(error => {
            if (!controller.signal.aborted) setError(adminError(error));
        });
        return () => controller.abort();
    }, [revision]);

    async function execute(action: () => Promise<void>) {
        setBusy(true);
        setError('');
        setNotice('');
        try { await action(); }
        catch (error) { setError(adminError(error)); }
        finally { setBusy(false); }
    }

    return <section className={styles.panel} aria-labelledby="publication-title">
        <h2 id="publication-title">Xem trước và xuất bản</h2>
        <ol className={styles.importSteps} aria-label="Quy trình xuất bản">
            <li>Rà soát ánh xạ</li><li>Chọn dữ liệu đã duyệt</li><li>Xem trước</li><li>Xác nhận</li><li>Xuất bản</li><li>Kiểm tra / hoàn tác</li>
        </ol>
        <p>Chọn bản ghi đã duyệt. Xem trước các thay đổi, xác nhận phạm vi và bằng chứng rồi mới xuất bản.</p>
        {error && <p className={styles.error} role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <button type="button" className={styles.secondary} disabled={!open || !ids.length || busy} onClick={() => void execute(async () => {
            setResult(undefined);
            setEvidence('');
            const { data } = await apiClient.post<Preview>(root + '/preview', { ids });
            setResult({ ids, preview: data });
        })}>Xem trước {open ? ids.length : 0} bản ghi</button>
        {preview && <>
            <p>{number.format(ids.length)} bản ghi được chọn · {number.format(preview.inserted)} thêm mới · {number.format(preview.updated)} cập nhật · {number.format(preview.unchanged)} giữ nguyên
                {' · ' + number.format(preview.conflicting) + ' xung đột · ' + number.format(preview.rejected) + ' từ chối'}</p>
            {!preview.enabled && <p>Xuất bản đang tắt trong cấu hình máy chủ.</p>}
            <ul>{preview.items.map(item => <li key={item.id}>
                {item.provider} {item.externalId} · {item.version} · {labels[item.outcome] ?? item.outcome} · {item.reason}
                {item.target && ' · đích ' + item.target}{item.value !== null && ' · giá trị ' + number.format(item.value)}
            </li>)}</ul>
            <form onSubmit={event => {
                event.preventDefault();
                void execute(async () => {
                    const { data } = await apiClient.post<{ id: number }>(root, { ids, token: preview.token, evidence });
                    setNotice('Đã xuất bản lượt ' + data.id);
                    setResult(undefined);
                    setEvidence('');
                    refresh(value => value + 1);
                    onPublicationSuccess();
                });
            }}>
                <label className={styles.field}>Bằng chứng đối chiếu
                    <textarea required minLength={12} maxLength={2000} value={evidence} onChange={event => setEvidence(event.target.value)} />
                </label>
                <button className={styles.button} disabled={busy || !preview.enabled || !(preview.inserted + preview.updated) ||
                    !!(preview.conflicting + preview.rejected) || evidence.trim().length < 12}>Xác nhận xuất bản</button>
            </form>
        </>}
        <h3>Lịch sử xuất bản</h3>
        {!history && !error && <p role="status">Đang tải lịch sử xuất bản…</p>}
        {history?.length === 0 && <p>Chưa có lượt xuất bản. Không có bản ghi xuất bản nào để hoàn tác.</p>}
        {history?.map(item => <article key={item.id}>
            <p>Lượt {item.id} · {number.format(item.item_count)} bản ghi · {item.actor_label} · {time(item.published_at)}
                {item.rolled_back_at ? ' · Đã hoàn tác' : item.source_stale ? ' · Nguồn cập nhật lỗi, đang giữ bản đã xuất bản' : ''}</p>
            <p>{item.evidence}</p>
            <div className={styles.actions}>
                <button className={styles.secondary} aria-expanded={expanded === item.id} onClick={() =>
                    setExpanded(expanded === item.id ? undefined : item.id)}>Nguồn gốc lượt {item.id}</button>
                {!item.rolled_back_at && <button className={styles.secondary} onClick={() => setRollback(item.id)}>Hoàn tác lượt {item.id}</button>}
            </div>
            {rollback === item.id && <div role="group" aria-label="Xác nhận hoàn tác">
                <p>Gỡ các bản ghi do lượt này tạo hoặc khôi phục giá trị trước lần cập nhật. Hệ thống chặn khi đích đã được chỉnh sửa hoặc còn lượt phụ thuộc.</p>
                <button className={styles.secondary} disabled={busy} onClick={() => void execute(async () => {
                    await apiClient.post(root + '/' + item.id + '/rollback');
                    setRollback(undefined);
                    setNotice('Đã hoàn tác lượt ' + item.id);
                    setResult(undefined);
                    refresh(value => value + 1);
                })}>Xác nhận hoàn tác</button>
                <button className={styles.secondary} disabled={busy} onClick={() => setRollback(undefined)}>Hủy</button>
            </div>}
            {expanded === item.id && <Provenance id={item.id} />}
        </article>)}
    </section>;
}
