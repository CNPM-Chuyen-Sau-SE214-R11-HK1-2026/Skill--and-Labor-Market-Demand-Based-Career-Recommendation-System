import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActionButton, OperationNotice } from './AdminActions';
import { useModalDialog } from './useModalDialog';
import ui from './DataPublicationPanel.module.css';
import { formatDateTimeVi } from '../../utils/formatters';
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
type Preview = { enabled: boolean; token: string; inserted: number; updated: number; unchanged: number;
    conflicting: number; rejected: number; items: { id: number; externalId: string; provider: string;
        version: string; outcome: string; reason: string; target: string; value: number | null }[] };
type Published = { id: number; evidence: string; actor_label: string; published_at: string;
    rolled_back_at: string | null; item_count: number; source_stale: boolean };
type Source = { observation_id: number; provider: string; external_id: string; source_version: string;
    source_url: string; target_id: number; region: string | null; observed_on: string | null;
    previous_publication_id: number | null };

const providerName = (value: string) => ({ ONET: 'O*NET®', TECHJOBS: 'TechJobs.vn' }[value] ?? value);
function Icon({ rollback = false }: { rollback?: boolean }) {
    return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d={rollback ? 'M9 4 3 10l6 6 M3 10h11a6 6 0 0 1 0 12' : 'M8 3H5v18h14V7l-4-4H8 M9 11h6 M9 15h6'} />
    </svg>;
}

function PublicationModal({ title, busy, onClose, children }: {
    title: string; busy: boolean; onClose: () => void; children: ReactNode;
}) {
    const dialog = useModalDialog();
    return <dialog ref={dialog} className={styles.dialog + ' ' + ui.dialog} aria-labelledby="publication-modal-title"
        onCancel={event => { event.preventDefault(); event.stopPropagation(); if (!busy) onClose(); }}>
        <h2 id="publication-modal-title">{title}</h2>
        {children}
        <div className={styles.actions}><ActionButton tone="neutral" autoFocus disabled={busy} onClick={onClose}>Đóng</ActionButton></div>
    </dialog>;
}

function HistoryMetadata({ id }: { id: number }) {
    const [items, setItems] = useState<Source[]>();
    const [error, setError] = useState(false);
    const [attempt, retry] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        setError(false);
        apiClient.get<Source[]>(root + '/' + id + '/items', { signal: controller.signal }).then(({ data }) => {
            if (!controller.signal.aborted) setItems(data);
        }).catch(() => { if (!controller.signal.aborted) setError(true); });
        return () => controller.abort();
    }, [id, attempt]);
    const text = (key: 'provider' | 'source_version') => items
        ? [...new Set(items.map(item => key === 'provider' ? providerName(item[key]) : item[key]).filter(Boolean))].join(', ') || 'Chưa có'
        : 'Đang tải…';
    return <><td>{error ? <ActionButton tone="neutral" onClick={() => retry(value => value + 1)}>Thử tải nguồn</ActionButton> : text('provider')}</td>
        <td>{error ? 'Không tải được' : text('source_version')}</td></>;
}

function Provenance({ id, evidence = '' }: { id: number; evidence?: string }) {
    const [items, setItems] = useState<Source[]>();
    const [error, setError] = useState('');
    const [attempt, retry] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        setError(''); setItems(undefined);
        apiClient.get<Source[]>(root + '/' + id + '/items', { signal: controller.signal }).then(({ data }) => {
            if (!controller.signal.aborted) setItems(data);
        }).catch(error => {
            if (!controller.signal.aborted) setError(adminError(error));
        });
        return () => controller.abort();
    }, [id, attempt]);
    if (error) return <div role="alert"><p>{error}</p><ActionButton tone="neutral" onClick={() => retry(value => value + 1)}>Thử tải nguồn gốc</ActionButton></div>;
    if (!items) return <p role="status">Đang tải nguồn gốc…</p>;
    if (!items.length) return <p>Chưa có thông tin nguồn gốc chi tiết.</p>;
    return <>{items.some(item => item.provider === 'TECHJOBS') && evidence.includes('O*NET') &&
        <OperationNotice tone="error">Bằng chứng lịch sử gắn metadata O*NET cho mẫu TechJobs. Cần đối chiếu lại; giữ nguyên lịch sử đã lưu.</OperationNotice>}
        <ul className={ui.provenance}>{items.map(item => <li key={item.observation_id}>
        <a href={item.source_url} target="_blank" rel="noreferrer">{providerName(item.provider)} · {item.external_id}</a>
        <dl>
            <div><dt>Phiên bản</dt><dd>{item.source_version || 'Chưa có'}</dd></div>
            <div><dt>Quan sát / ID đích</dt><dd>{item.observation_id} / {item.target_id}</dd></div>
            <div><dt>Khu vực</dt><dd>{item.region ? regionLabel(item.region) : 'Chưa có'}</dd></div>
            <div><dt>Ngày quan sát</dt><dd>{item.observed_on ? snapshotLabel(item.observed_on) : 'Chưa có'}</dd></div>
            {item.previous_publication_id && <div><dt>Cập nhật từ lượt</dt><dd>{item.previous_publication_id}</dd></div>}
        </dl>
    </li>)}</ul></>;
}

export default function DataPublicationPanel({ ids, open, onPublicationSuccess }: {
    ids: number[]; open: boolean; onPublicationSuccess: () => void;
}) {
    const [result, setResult] = useState<{ ids: number[]; preview: Preview }>();
    const [history, setHistory] = useState<Published[]>();
    const [revision, refresh] = useState(0);
    const [expanded, setExpanded] = useState<Published>();
    const [rollback, setRollback] = useState<number>();
    const [evidence, setEvidence] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [publishedSelection, setPublishedSelection] = useState<number[]>();
    const [historyError, setHistoryError] = useState('');
    const [historyPage, setHistoryPage] = useState(0);
    const actionLock = useRef(false);
    const preview = result?.ids === ids && open ? result.preview : undefined;

    useEffect(() => {
        const controller = new AbortController();
        apiClient.get<Published[]>(root, { signal: controller.signal }).then(({ data }) => {
            if (!controller.signal.aborted) { setHistory(data); setHistoryError(''); setHistoryPage(0); }
        }).catch(error => {
            if (!controller.signal.aborted) setHistoryError(adminError(error));
        });
        return () => controller.abort();
    }, [revision]);

    async function execute(action: () => Promise<void>) {
        if (actionLock.current) return;
        actionLock.current = true;
        setBusy(true);
        setError('');
        setNotice('');
        try { await action(); }
        catch (error) { setError(adminError(error)); }
        finally { actionLock.current = false; setBusy(false); }
    }

    const currentStep = publishedSelection === ids ? 5
        : preview ? (evidence.trim().length >= 12 ? 4 : 3) : open && ids.length ? 2 : 0;
    return <div className={ui.publication}>
        <section className={styles.panel} aria-labelledby="publication-title">
        <h2 id="publication-title">Xem trước và xuất bản</h2>
        <ol className={ui.stepper} aria-label="Quy trình xuất bản">
            {['Rà soát ánh xạ', 'Chọn dữ liệu đã duyệt', 'Xem trước', 'Bằng chứng', 'Xuất bản', 'Kiểm tra kết quả'].map((label, index) =>
                <li key={label} data-state={index < currentStep ? 'complete' : index === currentStep ? 'current' : 'pending'}
                    aria-current={index === currentStep ? 'step' : undefined}>
                    <span className={ui.stepNumber}>{index < currentStep ? '✓' : index + 1}</span>
                    <span>{label}<small>{index < currentStep ? 'Đã hoàn tất' : index === currentStep ? 'Bước hiện tại' : 'Chờ thực hiện'}</small></span>
                </li>)}
        </ol>
        <p>Chọn bản ghi đã duyệt. Xem trước các thay đổi, xác nhận phạm vi và bằng chứng rồi mới xuất bản.</p>
        </section>
        <section className={styles.panel} aria-labelledby="publication-selection-title" aria-busy={busy}>
        <h3 id="publication-selection-title">Dữ liệu được chọn và xem trước</h3>
        <p className={ui.description}>{number.format(open ? ids.length : 0)} bản ghi được chọn.</p>
        {error && <p className={styles.error} role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <ActionButton tone="primary" disabled={!open || !ids.length || busy} onClick={() => void execute(async () => {
            setResult(undefined);
            setEvidence('');
            const { data } = await apiClient.post<Preview>(root + '/preview', { ids });
            setResult({ ids, preview: data });
        })}><Icon />Xem trước {open ? ids.length : 0} bản ghi</ActionButton>
        {(!open || !ids.length) && <p className={ui.empty}>Chọn bản ghi đã duyệt và xác nhận ánh xạ trong danh sách dữ liệu nguồn để bắt đầu.</p>}
        {preview && <>
            <p>{number.format(ids.length)} bản ghi được chọn · {number.format(preview.inserted)} thêm mới · {number.format(preview.updated)} cập nhật · {number.format(preview.unchanged)} giữ nguyên
                {' · ' + number.format(preview.conflicting) + ' xung đột · ' + number.format(preview.rejected) + ' từ chối'}</p>
            {!preview.enabled && <p>Xuất bản đang tắt trong cấu hình máy chủ.</p>}
            <ul>{preview.items.map(item => <li key={item.id}>
                {item.provider} {item.externalId} · {item.version} · {labels[item.outcome] ?? item.outcome} · {item.reason}
                {item.target && ' · đích ' + item.target}{item.value !== null && ' · giá trị ' + number.format(item.value)}
            </li>)}</ul>
            <form className={ui.confirmForm} onSubmit={event => {
                event.preventDefault();
                void execute(async () => {
                    const { data } = await apiClient.post<{ id: number }>(root, { ids, token: preview.token, evidence });
                    setNotice('Đã xuất bản lượt ' + data.id);
                    setPublishedSelection(ids);
                    setResult(undefined);
                    setEvidence('');
                    refresh(value => value + 1);
                    onPublicationSuccess();
                });
            }}>
                <label className={styles.field}>Bằng chứng đối chiếu
                    <textarea required minLength={12} maxLength={2000} value={evidence} onChange={event => setEvidence(event.target.value)} />
                </label>
                <ActionButton type="submit" disabled={busy || !preview.enabled || !(preview.inserted + preview.updated) ||
                    !!(preview.conflicting + preview.rejected) || evidence.trim().length < 12}><Icon />Xác nhận xuất bản</ActionButton>
            </form>
        </>}
        </section>
        <section className={styles.panel} aria-labelledby="publication-history-title">
        <div className={ui.sectionHeader}><div><h3 id="publication-history-title">Lịch sử xuất bản</h3>
            <p className={ui.description}>Tra cứu nguồn gốc và điều kiện hoàn tác từng lượt.</p></div>
            <ActionButton tone="neutral" disabled={busy} onClick={() => refresh(value => value + 1)}>Làm mới lịch sử</ActionButton></div>
        {!history && !historyError && <p role="status">Đang tải lịch sử xuất bản…</p>}
        {historyError && <div role="alert" className={styles.error}><p>{historyError}</p><ActionButton tone="neutral" onClick={() => refresh(value => value + 1)}>Thử tải lịch sử</ActionButton></div>}
        {history?.length === 0 && <p className={ui.empty}>Chưa có lượt xuất bản. Lịch sử và nguồn gốc sẽ xuất hiện sau khi xuất bản thành công.</p>}
        {!!history?.length && <div className={ui.tableScroll} role="region" aria-label="Lịch sử xuất bản, cuộn ngang để xem đầy đủ" tabIndex={0}>
        <table className={ui.historyTable}><caption>Các lượt xuất bản dữ liệu nguồn</caption>
            <thead><tr>{['Mã lượt', 'Nguồn', 'Phiên bản', 'Bản ghi', 'Người thao tác', 'Thời gian', 'Trạng thái', 'Thao tác'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
            <tbody>{history.slice(historyPage * 10, (historyPage + 1) * 10).map(item => <tr key={item.id}>
                <th scope="row">#{item.id}</th><HistoryMetadata id={item.id} /><td>{number.format(item.item_count)}</td>
                <td>{item.actor_label || 'Chưa có'}</td><td><time dateTime={item.published_at}>{formatDateTimeVi(item.published_at)}</time></td>
                <td><span className={ui.badge} data-state={item.rolled_back_at ? 'reverted' : item.source_stale ? 'stale' : 'published'}>
                    {item.rolled_back_at ? 'Đã hoàn tác' : item.source_stale ? 'Đã xuất bản · nguồn cũ' : 'Đã xuất bản'}</span>
                    {item.rolled_back_at && <small>{formatDateTimeVi(item.rolled_back_at)}</small>}</td>
                <td><div className={ui.rowActions}>
                    <ActionButton tone="neutral" aria-label={'Nguồn gốc lượt ' + item.id} onClick={() => setExpanded(item)}><Icon />Nguồn gốc</ActionButton>
                    {!item.rolled_back_at && <ActionButton tone="destructive" className={ui.rollback} disabled={busy}
                        aria-label={'Hoàn tác lượt ' + item.id} onClick={() => { setError(''); setRollback(item.id); }}><Icon rollback />Hoàn tác</ActionButton>}
                </div></td>
            </tr>)}</tbody>
        </table></div>}
        {!!history && history.length > 10 && <nav className={styles.pager} aria-label="Phân trang lịch sử xuất bản">
            <span>Trang {historyPage + 1}/{Math.ceil(history.length / 10)} trong {history.length} lượt đã tải</span>
            <ActionButton tone="neutral" disabled={!historyPage} onClick={() => setHistoryPage(value => value - 1)}>Trang trước</ActionButton>
            <ActionButton tone="neutral" disabled={(historyPage + 1) * 10 >= history.length} onClick={() => setHistoryPage(value => value + 1)}>Trang sau</ActionButton>
        </nav>}
        {history?.filter(item => item.id === rollback).map(item => <PublicationModal key={item.id}
            title={'Hoàn tác lượt ' + item.id} busy={busy} onClose={() => setRollback(undefined)}>
                <p><strong>{number.format(item.item_count)} bản ghi</strong> thuộc lượt này sẽ được kiểm tra để hoàn tác.</p>
                <div className={ui.warning}><p>Gỡ các bản ghi do lượt này tạo hoặc khôi phục giá trị trước lần cập nhật. Kết quả hiển thị và gợi ý dựa trên dữ liệu này có thể thay đổi.</p>
                <p>Hệ thống chặn khi đích đã được chỉnh sửa hoặc còn lượt phụ thuộc. Cần hoàn tác lượt phụ thuộc trước.</p></div>
                <Provenance id={item.id} evidence={item.evidence} />
                <OperationNotice tone="error">{error}</OperationNotice>
                <div className={styles.actions}><ActionButton tone="neutral" disabled={busy} onClick={() => setRollback(undefined)}>Hủy</ActionButton>
                <ActionButton tone="destructive" className={ui.rollback} disabled={busy} onClick={() => void execute(async () => {
                    await apiClient.post(root + '/' + item.id + '/rollback');
                    setRollback(undefined);
                    setNotice('Đã hoàn tác lượt ' + item.id);
                    setPublishedSelection(undefined);
                    setResult(undefined);
                    refresh(value => value + 1);
                })}><Icon rollback />{busy ? 'Đang hoàn tác…' : 'Xác nhận hoàn tác'}</ActionButton></div>
        </PublicationModal>)}
        {expanded && <PublicationModal title={'Nguồn gốc lượt ' + expanded.id} busy={false} onClose={() => setExpanded(undefined)}>
            <h3>Bằng chứng đối chiếu</h3><p className={ui.evidence}>{expanded.evidence || 'Chưa có bằng chứng được lưu.'}</p>
            <h3>Bản ghi và tài liệu nguồn</h3><Provenance id={expanded.id} evidence={expanded.evidence} />
        </PublicationModal>}
        </section>
    </div>;
}
