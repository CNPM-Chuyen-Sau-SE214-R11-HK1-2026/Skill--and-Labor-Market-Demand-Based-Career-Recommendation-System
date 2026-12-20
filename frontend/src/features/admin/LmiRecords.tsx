import { useCallback, useId, useState } from 'react';
import { adminApi, type AdminLmiRecord } from './adminApi';
import { ActionButton, OperationNotice } from './AdminActions';
import { marketNumber, regionLabel, snapshotLabel } from './marketLabels';
import { marketEvidenceLabel } from '../../types/marketEvidence';
import { useModalDialog } from './useModalDialog';
import { useAdminResource } from './useAdminResource';
import styles from './Admin.module.css';

const initial = { query: '', region: '', snapshotDate: '' };

function LmiDetails({ item, close }: { item: AdminLmiRecord; close: () => void }) {
    const titleId = useId();
    const dialog = useModalDialog();
    return <dialog ref={dialog} className={styles.dialog} aria-labelledby={titleId} onCancel={event => {
        event.preventDefault();
        close();
    }}>
        <h2 id={titleId}>Chi tiết bản ghi #{item.id}</h2>
        <dl className={styles.auditDetails}>
            <dt>Nghề nghiệp</dt><dd>{item.occupationTitle} ({item.occupationCode})</dd>
            <dt>Khu vực</dt><dd>{regionLabel(item.region)}</dd>
            <dt>Ngày thống kê</dt><dd>{snapshotLabel(item.snapshotDate)}</dd>
            {item.marketEvidence && <><dt>Nguồn và phạm vi</dt><dd>{marketEvidenceLabel(item.marketEvidence)}</dd></>}
            <dt>Điểm nhu cầu /100</dt><dd>{marketNumber(item.demandScore)}</dd>
            <dt>Tin tuyển dụng</dt><dd>{marketNumber(item.openJobPostingsCount)} tin</dd>
            <dt>Tăng trưởng (%)</dt><dd>{marketNumber(item.growthRatePct)}</dd>
            <dt>Chỉ số cạnh tranh</dt><dd>{marketNumber(item.competitiveIndex)}</dd>
            <dt>Cập nhật lần cuối</dt><dd>{new Date(item.updatedAt).toLocaleString('vi-VN')}</dd>
        </dl>
        <ActionButton tone="neutral" onClick={close}>Đóng</ActionButton>
    </dialog>;
}

export function LmiRecords() {
    const [draft, setDraft] = useState(initial);
    const [filters, setFilters] = useState(initial);
    const [page, setPage] = useState(0);
    const [selected, setSelected] = useState<AdminLmiRecord>();
    const regions = useAdminResource(adminApi.lmiRegions);
    const load = useCallback((signal: AbortSignal) => adminApi.lmiRecords({
        ...filters, snapshotDate: filters.snapshotDate || undefined, page, size: 20,
    }, signal), [filters, page]);
    const result = useAdminResource(load);
    return <section className={styles.panel} aria-label="Danh sách bản ghi thị trường">
        <form className={styles.toolbar} onSubmit={e => {
            e.preventDefault();
            setPage(0);
            setFilters({ ...draft, query: draft.query.trim() });
        }}>
            <label className={styles.field}>Tên hoặc mã nghề
                <input type="search" maxLength={200} value={draft.query} onChange={e => setDraft({ ...draft, query: e.target.value })} />
            </label>
            <label className={styles.field}>Khu vực
                <select value={draft.region} onChange={e => setDraft({ ...draft, region: e.target.value })}>
                    <option value="">Tất cả khu vực</option>
                    {regions.data?.map(region => <option key={region} value={region}>{regionLabel(region)}</option>)}
                </select>
            </label>
            <label className={styles.field}>Ngày thống kê
                <input type="date" value={draft.snapshotDate} onChange={e => setDraft({ ...draft, snapshotDate: e.target.value })} />
            </label>
            <ActionButton type="submit">Áp dụng</ActionButton>
            <ActionButton tone="neutral" onClick={() => { setDraft(initial); setFilters({ ...initial }); setPage(0); }}>Bỏ lọc</ActionButton>
        </form>
        {regions.error && <OperationNotice tone="error">Không tải được khu vực. <button type="button" className={styles.textButton} onClick={regions.retry}>Tải lại khu vực</button></OperationNotice>}
        {result.loading && <p role="status">Đang tải bản ghi LMI…</p>}
        {result.error && <OperationNotice tone="error">{result.error} <ActionButton tone="neutral" onClick={result.retry}>Thử lại</ActionButton></OperationNotice>}
        {result.data && <>
            {result.data.content.length === 0 ? <p role="status">Không có bản ghi phù hợp.</p> : <>
                <p className={styles.muted}>{marketNumber(result.data.totalElements)} bản ghi phù hợp</p>
                <div className={styles.tableWrap} tabIndex={0} role="region" aria-label="Bảng bản ghi LMI">
                    <table className={`${styles.table} ${styles.marketTable}`}>
                        <thead><tr><th scope="col">Nghề nghiệp</th><th scope="col">Khu vực</th><th scope="col">Ngày thống kê</th>
                            <th scope="col">Điểm nhu cầu /100</th><th scope="col">Tin tuyển dụng (tin)</th><th scope="col">Chi tiết</th></tr></thead>
                        <tbody>{result.data.content.map(item => <tr key={item.id}>
                            <td><strong>{item.occupationTitle}</strong><br /><small>{item.occupationCode}</small></td>
                            <td>{regionLabel(item.region)}</td><td>{snapshotLabel(item.snapshotDate)}</td>
                            <td>{marketNumber(item.demandScore)}</td><td>{marketNumber(item.openJobPostingsCount)}</td>
                            <td><ActionButton tone="neutral" aria-label={`Xem bản ghi #${item.id}`} onClick={() => setSelected(item)}>Xem</ActionButton></td>
                        </tr>)}</tbody>
                    </table>
                </div>
            </>}
            {(result.data.totalPages > 1 || page > 0) && <div className={styles.pager}>
                <span>Trang {page + 1}/{Math.max(page + 1, result.data.totalPages)}</span>
                <div className={styles.actions}>
                    <ActionButton tone="neutral" disabled={page === 0} onClick={() => setPage(n => n - 1)}>Trước</ActionButton>
                    <ActionButton tone="neutral" disabled={result.data.last} onClick={() => setPage(n => n + 1)}>Tiếp</ActionButton>
                </div>
            </div>}
        </>}
        {selected && <LmiDetails item={selected} close={() => setSelected(undefined)} />}
    </section>;
}
