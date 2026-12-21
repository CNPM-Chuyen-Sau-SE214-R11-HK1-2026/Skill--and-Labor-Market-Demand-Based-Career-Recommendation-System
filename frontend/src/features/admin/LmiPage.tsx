import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { adminApi, adminError } from './adminApi';
import { ConfirmDialog } from './ConfirmDialog';
import { ActionButton, OperationNotice } from './AdminActions';
import { mutationFeedback } from './mutationFeedback';
import { AuditLog } from './AuditPage';
import { LmiRecords } from './LmiRecords';
import type { LmiItem, LmiResult } from './model';
import { createLmiPreview, isCurrentLmiPreview, type ValidatedLmiPreview } from './lmiPreview';
import { lmiCsvTemplate, lmiCsvToJson } from './lmiCsv';
import { createImportOperationKey } from './lmiOperationKey';
import styles from './Admin.module.css';
import { regionLabel } from './marketLabels';

const example = JSON.stringify({ items: [{ occupationCode: 'SOC-15-1252', region: 'HCMC', demandScore: 80, openJobPostingsCount: 120, snapshotDate: '2026-11-01' }] }, null, 2);
type OccupationLabel = { code: string; title: string };
const columns: { key: keyof LmiItem; label: string }[] = [
    { key: 'occupationCode', label: 'Mã nghề' }, { key: 'occupationId', label: 'ID nghề' },
    { key: 'region', label: 'Khu vực' }, { key: 'snapshotDate', label: 'Ngày thống kê' },
    { key: 'demandScore', label: 'Điểm nhu cầu' }, { key: 'growthRatePct', label: 'Tăng trưởng (%)' },
    { key: 'openJobPostingsCount', label: 'Số tin tuyển dụng' }, { key: 'competitiveIndex', label: 'Chỉ số cạnh tranh' },
];

export default function LmiPage() {
    const [params] = useSearchParams();
    const history = params.get('tab') === 'history';
    const importing = params.get('tab') === 'import';
    const list = !history && !importing;
    return <div className={styles.page}>
        <header className={styles.heading}>
            <span className={styles.eyebrow}>DỮ LIỆU THỊ TRƯỜNG</span>
            <h1>{history ? 'Lịch sử nhập LMI' : importing ? 'Nhập chỉ số LMI' : 'Danh sách dữ liệu thị trường'}</h1>
            {history
                ? <p>Các lô đã nhập thành công từ nhật ký hệ thống.</p>
                : importing && <p>Nạp theo lô tối đa 500 bản ghi. Máy chủ kiểm tra và cập nhật nguyên tử theo nghề, khu vực, ngày thống kê.</p>}
        </header>
        <nav className={`${styles.segmented} ${styles.pageNav}`} aria-label="Quản lý dữ liệu thị trường">
            <Link to="/admin/lmi" aria-current={list ? 'page' : undefined}>Danh sách dữ liệu</Link>
            <Link to="/admin/lmi?tab=import" aria-current={importing ? 'page' : undefined}>Nhập dữ liệu</Link>
            <Link to="/admin/lmi?tab=history" aria-current={history ? 'page' : undefined}>Lịch sử nhập</Link>
        </nav>
        {list && <LmiRecords />}
        <div hidden={!importing}><LmiImport active={importing} /></div>
        {history && <AuditLog fixedAction="LMI_BATCH_IMPORTED" />}
    </div>;
}

function LmiImport({ active }: { active: boolean }) {
    const [params] = useSearchParams();
    const occupationCode = params.get('occupationCode') ?? '';
    const [raw, setRaw] = useState('');
    const [preview, setPreview] = useState<ValidatedLmiPreview | null>(null);
    const [occupationLabels, setOccupationLabels] = useState<Map<string | number, OccupationLabel>>(new Map());
    const [manualError, setManualError] = useState('');
    const [error, setError] = useState('');
    const [result, setResult] = useState<LmiResult | null>(null);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [checking, setChecking] = useState(false);
    const validation = useRef<AbortController | null>(null);
    const lock = useRef(false);
    const operationKey = useRef<string>();
    const inputRevision = useRef(0);
    const [fileName, setFileName] = useState('');
    const [fileSize, setFileSize] = useState(0);
    const [dragging, setDragging] = useState(false);
    const currentPreview = isCurrentLmiPreview(raw, preview) ? preview : null;

    useEffect(() => {
        if (!active && !busy) setConfirmOpen(false);
    }, [active, busy]);
    useEffect(() => () => validation.current?.abort(), []);

    function updateInput(value: string) {
        validation.current?.abort();
        setChecking(false);
        inputRevision.current += 1;
        setRaw(value);
        setPreview(null);
        operationKey.current = undefined;
        setConfirmOpen(false);
        setError('');
        setResult(null);
        setFileName(''); setFileSize(0);
    }

    async function selectFile(file?: File) {
        if (!file || lock.current) return;
        operationKey.current = undefined;
        validation.current?.abort();
        setChecking(false);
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
                setRaw(/\.csv$/i.test(file.name) ? lmiCsvToJson(content) : content);
                setPreview(null);
                setConfirmOpen(false);
                setError('');
                setResult(null);
            }
        } catch (err) {
            if (revision === inputRevision.current) setError(adminError(err));
        }
    }

    async function validate() {
        if (lock.current || checking) return;
        validation.current?.abort();
        const controller = new AbortController();
        validation.current = controller;
        setConfirmOpen(false);
        setError('');
        setResult(null);
        setPreview(null);
        setChecking(true);
        try {
            const next = createLmiPreview(raw);
            await adminApi.validateLmi(next.items, controller.signal);
            const keys = [...new Set(next.items.map(item => item.occupationId ?? item.occupationCode!))];
            const labels = new Map<string | number, OccupationLabel>();
            for (let offset = 0; offset < keys.length && !controller.signal.aborted; offset += 8) {
                await Promise.all(keys.slice(offset, offset + 8).map(async key => {
                    try {
                        const occupation = typeof key === 'number'
                            ? await adminApi.occupationForEdit(key, controller.signal)
                            : (await adminApi.occupations(key, 0, controller.signal)).content
                                .find(item => item.code.toLowerCase() === key.toLowerCase());
                        if (occupation) labels.set(key, occupation);
                    } catch {
                        // Lỗi tải nhãn không thay đổi kết quả xác thực lô từ máy chủ.
                    }
                }));
            }
            if (!controller.signal.aborted) {
                const key = operationKey.current ?? createImportOperationKey();
                operationKey.current = key;
                setOccupationLabels(labels);
                setPreview(next);
            }
        } catch (err) {
            if (!controller.signal.aborted) setError(adminError(err));
        } finally {
            if (!controller.signal.aborted) setChecking(false);
        }
    }

    function addManualRecord(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (lock.current) return;
        const form = event.currentTarget;
        const values = new FormData(form);
        const item = Object.fromEntries([...values].flatMap(([key, value]) => {
            const text = String(value).trim();
            if (!text) return [];
            return [[key, ['demandScore', 'openJobPostingsCount', 'growthRatePct', 'competitiveIndex']
                .includes(key) ? Number(text) : text]];
        }));
        try {
            const previous = raw.trim() ? createLmiPreview(raw).items : [];
            const draft = JSON.stringify({ items: [...previous, item] }, null, 2);
            createLmiPreview(draft);
            updateInput(draft);
            setManualError('');
            form.reset();
        } catch (err) {
            setManualError(adminError(err));
        }
    }

    async function submit() {
        if (lock.current || !currentPreview || result || !operationKey.current) return;
        lock.current = true;
        setBusy(true);
        setError('');
        try {
            // Copy only from the immutable, currently displayed preview snapshot.
            const items = currentPreview.items.map(item => ({ ...item }));
            const response = await adminApi.importLmi(items, operationKey.current);
            setResult(response);
            setPreview(null);
            operationKey.current = undefined;
            setConfirmOpen(false);
        } catch (err) {
            setError(mutationFeedback(`nhập lô LMI ${fileName ? `“${fileName}”` : 'từ JSON'} (${currentPreview.items.length} bản ghi)`, err, adminError(err)));
        } finally {
            lock.current = false;
            setBusy(false);
        }
    }

    return <>
        {occupationCode && <p className={styles.notice}>Nghề được chọn cho biểu mẫu nhập từng bản ghi: <strong>{occupationCode}</strong>. Nội dung JSON/tệp hiện có được giữ nguyên; chỉ ghi dữ liệu sau khi kiểm tra và xác nhận.</p>}
        <ol className={styles.importSteps} aria-label="Tiến độ nhập dữ liệu">
            <li aria-current={!currentPreview && !result ? 'step' : undefined}>Chọn dữ liệu</li>
            <li aria-current={currentPreview && !confirmOpen && !result ? 'step' : undefined}>Kiểm tra</li>
            <li aria-current={confirmOpen && !result ? 'step' : undefined}>Xác nhận</li>
            <li aria-current={result ? 'step' : undefined}>Kết quả</li>
        </ol>
        <details className={styles.panel}>
            <summary>Nhập từng bản ghi</summary>
            <form onSubmit={addManualRecord}>
                <fieldset disabled={busy} className={styles.toolbar}>
                    <label className={styles.field}>Mã nghề<input name="occupationCode" defaultValue={occupationCode} key={occupationCode} required maxLength={100} /></label>
                    <label className={styles.field}>Khu vực<input name="region" list="lmi-common-regions" required maxLength={50} /></label>
                    <datalist id="lmi-common-regions">{['NATIONAL', 'HCMC', 'HANOI', 'DANANG'].map(code => <option key={code} value={regionLabel(code)} />)}</datalist>
                    <label className={styles.field}>Ngày thống kê<input name="snapshotDate" type="date" required /></label>
                    <label className={styles.field}>Điểm nhu cầu<input name="demandScore" type="number" min="0" max="100" step="0.01" required /></label>
                    <label className={styles.field}>Số tin tuyển dụng<input name="openJobPostingsCount" type="number" min="0" step="1" /></label>
                    <label className={styles.field}>Tăng trưởng (%)<input name="growthRatePct" type="number" step="0.01" /></label>
                    <label className={styles.field}>Chỉ số cạnh tranh<input name="competitiveIndex" type="number" step="0.01" /></label>
                    <button className={styles.secondary} type="submit">Thêm vào lô</button>
                </fieldset>
                {manualError && <OperationNotice tone="error">{manualError}</OperationNotice>}
            </form>
        </details>
        <form className={styles.panel} onSubmit={event => { event.preventDefault(); validate(); }}>
            <div className={styles.toolbar}>
                <button type="button" className={styles.secondary} disabled={busy} onClick={() => updateInput(example)}>Chèn JSON mẫu</button>
                <a className={styles.secondary} download="mau-nhap-lmi.csv"
                    href={`data:text/csv;charset=utf-8,${encodeURIComponent(lmiCsvTemplate)}`}>Tải mẫu CSV</a>
                <div className={`${styles.fileDrop} ${dragging?styles.fileDropActive:''}`} onDragOver={event=>{event.preventDefault();setDragging(true);}} onDragLeave={()=>setDragging(false)} onDrop={event=>{event.preventDefault();setDragging(false);void selectFile(event.dataTransfer.files?.[0]);}}>
                    <span aria-hidden="true">⇧</span><strong>{fileName || 'Chọn hoặc thả tệp JSON hoặc CSV vào đây'}</strong><small>{fileName ? `${(fileSize/1024).toLocaleString('vi-VN',{maximumFractionDigits:1})} KB · tối đa 2 MB` : 'Tối đa 2 MB · chỉ ghi dữ liệu khi xác nhận nhập'}</small>
                    <label className={styles.fileButton}>Chọn tệp<input type="file" accept=".json,.csv,application/json,text/csv" disabled={busy} onChange={event => {
                    const file = event.currentTarget.files?.[0];
                    void selectFile(file);
                    event.currentTarget.value = '';
                }} /></label>{fileName && <button type="button" className={styles.textButton} disabled={busy} onClick={()=>updateInput('')}>Xóa tệp</button>}
                </div>
            </div>
            <label className={styles.field}>Nội dung JSON<textarea required value={raw} disabled={busy} onChange={event => updateInput(event.target.value)} placeholder={'{"items": [...]}'}/></label>
            <p className={styles.muted}>Chỉ dùng dữ liệu đã được kiểm duyệt. Mẫu minh họa không phải dữ liệu thị trường thật.</p>
            <button className={styles.button} disabled={busy || checking || !!result || !raw.trim()} type="submit">{checking ? 'Đang xác minh…' : 'Kiểm tra và xem trước'}</button>
        </form>
        {!confirmOpen && <OperationNotice tone="error">{error}</OperationNotice>}
            {currentPreview && <section className={styles.panel} aria-label="Xem trước lô LMI đã kiểm tra">
            <h2 className={styles.sectionTitle}>Xem trước dữ liệu đã kiểm tra</h2>
            <p>{currentPreview.items.length.toLocaleString('vi-VN')} bản ghi hợp lệ. Đây chính là dữ liệu sẽ gửi khi xác nhận.</p>
            <div className={styles.tableWrap} tabIndex={0} role="region" aria-label="Bảng xem trước LMI">
                <table className={styles.table}>
                    <thead><tr>{columns.map(column => <th key={column.key}>{column.label}</th>)}</tr></thead>
                    <tbody>{currentPreview.items.map((item, index) => <tr key={`${item.occupationId ?? item.occupationCode}-${item.region}-${item.snapshotDate}-${index}`}>
                        {columns.map(column => {
                            const label = occupationLabels.get(item.occupationId ?? item.occupationCode!);
                            return <td key={column.key}>{column.key === 'occupationCode'
                                ? (label ? `${label.title} · ${label.code}` : item.occupationCode ?? 'Chưa tải được tên và mã nghề')
                                : column.key === 'region' && item.region ? regionLabel(item.region) : item[column.key] ?? '—'}</td>;
                        })}
                    </tr>)}</tbody>
                </table>
            </div>
            <ActionButton tone="warning" disabled={busy} onClick={() => { setError(''); setConfirmOpen(true); }}>Xác nhận nhập {currentPreview.items.length} bản ghi</ActionButton>
        </section>}
        {result && <><OperationNotice tone="success"><strong>Đã nhập lô LMI {fileName ? `“${fileName}”` : 'từ JSON'}</strong><p>Đã xử lý: {result.totalRecordsProcessed} · Thêm mới: {result.recordsInserted} · Cập nhật: {result.recordsUpdated}</p><small>{result.timestamp}</small></OperationNotice>
            <ActionButton onClick={() => updateInput('')}>Bắt đầu lần nhập mới</ActionButton></>}
        {confirmOpen && currentPreview && <ConfirmDialog title="Xác nhận nhập dữ liệu LMI"
            prompt={`Nhập ${currentPreview.items.length} bản ghi đã kiểm tra ${fileName ? `từ “${fileName}”` : 'từ JSON'}? Máy chủ sẽ thêm bản ghi mới hoặc cập nhật bản ghi trùng nghề, khu vực và ngày thống kê. Toàn bộ lô được xử lý trong một giao dịch.`}
            busy={busy} error={error} onCancel={() => { if (!busy) setConfirmOpen(false); }} onConfirm={() => void submit()} />}
    </>;
}
