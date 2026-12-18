import { useRef, useState } from 'react';
import { adminApi, adminError } from './adminApi';
import { ConfirmDialog } from './ConfirmDialog';
import type { LmiItem, LmiResult } from './model';
import { createLmiPreview, isCurrentLmiPreview, type ValidatedLmiPreview } from './lmiPreview';
import styles from './Admin.module.css';

const example = JSON.stringify({ items: [{ occupationCode: 'SOC-15-1252', region: 'HCMC', demandScore: 80, openJobPostingsCount: 120, snapshotDate: '2026-11-01' }] }, null, 2);
const columns: { key: keyof LmiItem; label: string }[] = [
    { key: 'occupationCode', label: 'Mã nghề' }, { key: 'occupationId', label: 'ID nghề' },
    { key: 'region', label: 'Khu vực' }, { key: 'snapshotDate', label: 'Ngày thống kê' },
    { key: 'demandScore', label: 'Điểm nhu cầu' }, { key: 'growthRatePct', label: 'Tăng trưởng (%)' },
    { key: 'openJobPostingsCount', label: 'Số tin tuyển dụng' }, { key: 'competitiveIndex', label: 'Chỉ số cạnh tranh' },
];

export default function LmiPage() {
    const [raw, setRaw] = useState('');
    const [preview, setPreview] = useState<ValidatedLmiPreview | null>(null);
    const [error, setError] = useState('');
    const [result, setResult] = useState<LmiResult | null>(null);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const lock = useRef(false);
    const inputRevision = useRef(0);
    const [fileName, setFileName] = useState('');
    const [fileSize, setFileSize] = useState(0);
    const [dragging, setDragging] = useState(false);
    const currentPreview = isCurrentLmiPreview(raw, preview) ? preview : null;

    function updateInput(value: string) {
        inputRevision.current += 1;
        setRaw(value);
        setPreview(null);
        setConfirmOpen(false);
        setError('');
        setResult(null);
        setFileName(''); setFileSize(0);
    }

    async function selectFile(file?: File) {
        if (!file || lock.current) return;
        const revision = ++inputRevision.current;
        setRaw('');
        setFileName(file.name); setFileSize(file.size);
        setPreview(null);
        setConfirmOpen(false);
        setError('');
        setResult(null);
        if (file.size > 2_000_000) {
            setError('Tệp tối đa 2 MB.');
            return;
        }
        try {
            const content = await file.text();
            if (revision === inputRevision.current) {
                setRaw(content);
                setPreview(null);
                setConfirmOpen(false);
                setError('');
                setResult(null);
            }
        } catch (err) {
            if (revision === inputRevision.current) setError(adminError(err));
        }
    }

    function validate() {
        setConfirmOpen(false);
        setError('');
        setResult(null);
        try {
            setPreview(createLmiPreview(raw));
        } catch (err) {
            setPreview(null);
            setError(err instanceof Error ? err.message : adminError(err));
        }
    }

    async function submit() {
        if (lock.current || !currentPreview) return;
        lock.current = true;
        setBusy(true);
        setError('');
        try {
            // Copy only from the immutable, currently displayed preview snapshot.
            const items = currentPreview.items.map(item => ({ ...item }));
            const response = await adminApi.importLmi(items);
            setResult(response);
            setConfirmOpen(false);
        } catch (err) {
            setError(`${adminError(err)} Nếu yêu cầu bị gián đoạn, hãy kiểm tra dữ liệu trên máy chủ trước khi chủ động gửi lại.`);
        } finally {
            lock.current = false;
            setBusy(false);
        }
    }

    return <div className={styles.page}>
        <header className={styles.heading}><span className={styles.eyebrow}>DỮ LIỆU THỊ TRƯỜNG</span><h1>Nhập chỉ số LMI</h1><p>Nạp theo lô tối đa 500 bản ghi. Máy chủ kiểm tra và cập nhật nguyên tử theo nghề, khu vực, ngày thống kê.</p></header>
        <ol className={styles.importSteps} aria-label="Tiến độ nhập dữ liệu">
            <li aria-current={!currentPreview && !result ? 'step' : undefined}>Chuẩn bị JSON</li>
            <li aria-current={currentPreview && !result ? 'step' : undefined}>Kiểm tra và xác nhận</li>
            <li aria-current={result ? 'step' : undefined}>Kết quả nhập</li>
        </ol>
        <form className={styles.panel} onSubmit={event => { event.preventDefault(); validate(); }}>
            <div className={styles.toolbar}>
                <button type="button" className={styles.secondary} disabled={busy} onClick={() => updateInput(example)}>Chèn JSON mẫu</button>
                <div className={`${styles.fileDrop} ${dragging?styles.fileDropActive:''}`} onDragOver={event=>{event.preventDefault();setDragging(true);}} onDragLeave={()=>setDragging(false)} onDrop={event=>{event.preventDefault();setDragging(false);void selectFile(event.dataTransfer.files?.[0]);}}>
                    <span aria-hidden="true">⇧</span><strong>{fileName || 'Chọn hoặc thả tệp JSON vào đây'}</strong><small>{fileName ? `${(fileSize/1024).toLocaleString('vi-VN',{maximumFractionDigits:1})} KB · tối đa 2 MB` : 'Kéo thả là tùy chọn · dữ liệu chưa được gửi lên máy chủ'}</small>
                    <label className={styles.fileButton}>Chọn tệp<input type="file" accept=".json,application/json" disabled={busy} onChange={event => {
                    const file = event.currentTarget.files?.[0];
                    void selectFile(file);
                    event.currentTarget.value = '';
                }} /></label>{fileName && <button type="button" className={styles.textButton} disabled={busy} onClick={()=>updateInput('')}>Xóa tệp</button>}
                </div>
            </div>
            <label className={styles.field}>Nội dung JSON<textarea required value={raw} disabled={busy} onChange={event => updateInput(event.target.value)} placeholder={'{"items": [...]}'}/></label>
            <p className={styles.muted}>Chỉ dùng dữ liệu đã được kiểm duyệt. Mẫu minh họa không phải dữ liệu thị trường thật.</p>
            <button className={styles.button} disabled={busy || !raw.trim()} type="submit">Kiểm tra và xem trước</button>
        </form>
        {error && <div role="alert" className={styles.error}>{error}</div>}
            {currentPreview && <section className={styles.panel} aria-label="Xem trước lô LMI đã kiểm tra">
            <p className={styles.stage}><span>1. Chọn</span><span>2. Kiểm tra ✓</span><span>3. Xác nhận</span><span>4. Kết quả</span></p>
            <h2 className={styles.sectionTitle}>Xem trước dữ liệu đã kiểm tra</h2>
            <p>{currentPreview.items.length.toLocaleString('vi-VN')} bản ghi hợp lệ. Đây chính là dữ liệu sẽ gửi khi xác nhận.</p>
            <div className={styles.tableWrap} tabIndex={0} role="region" aria-label="Bảng xem trước LMI">
                <table className={styles.table}>
                    <thead><tr>{columns.map(column => <th key={column.key}>{column.label}</th>)}</tr></thead>
                    <tbody>{currentPreview.items.map((item, index) => <tr key={`${item.occupationId ?? item.occupationCode}-${item.region}-${item.snapshotDate}-${index}`}>
                        {columns.map(column => <td key={column.key}>{item[column.key] ?? '—'}</td>)}
                    </tr>)}</tbody>
                </table>
            </div>
            <button type="button" className={styles.button} disabled={busy} onClick={() => setConfirmOpen(true)}>Xác nhận nhập {currentPreview.items.length} bản ghi</button>
        </section>}
        {result && <section className={styles.success} role="status"><strong>Nạp thành công</strong><p>Đã xử lý: {result.totalRecordsProcessed} · Thêm mới: {result.recordsInserted} · Cập nhật: {result.recordsUpdated}</p><small>{result.timestamp}</small></section>}
        {confirmOpen && currentPreview && <ConfirmDialog title="Xác nhận nhập dữ liệu LMI"
            prompt={`Gửi ${currentPreview.items.length} bản ghi đã kiểm tra đến máy chủ? Không tự gửi lại nếu kết nối bị gián đoạn; hãy kiểm tra dữ liệu trước.`}
            busy={busy} error={error} onCancel={() => { if (!busy) setConfirmOpen(false); }} onConfirm={() => void submit()} />}
    </div>;
}
