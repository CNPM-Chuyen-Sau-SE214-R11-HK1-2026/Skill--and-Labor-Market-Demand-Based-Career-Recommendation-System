import { useCallback, useId, useState } from 'react';
import { formatDateTimeVi } from '../../utils/formatters';
import { Select } from '../../components/common/Select';
import { DateInput } from '../../components/common/DateInput';
import { adminApi, type AdminLmiRecord, type LmiSortKey } from './adminApi';
import { ActionButton, OperationNotice } from './AdminActions';
import { marketNumber, regionLabel, snapshotLabel } from './marketLabels';
import { marketEvidenceLabel } from '../../types/marketEvidence';
import { useModalDialog } from './useModalDialog';
import { useAdminResource } from './useAdminResource';
import styles from './Admin.module.css';

const initial = { query: '', region: '', snapshotDate: '' };
type SortState = { key: LmiSortKey; direction: 'asc' | 'desc' };
const columns: { key: LmiSortKey; label: string; numeric?: boolean }[] = [
    { key: 'occupation', label: 'Nghề nghiệp' },
    { key: 'region', label: 'Khu vực' },
    { key: 'snapshotDate', label: 'Ngày thống kê' },
    { key: 'demandScore', label: 'Điểm nhu cầu /100', numeric: true },
    { key: 'openJobPostings', label: 'Tin tuyển dụng', numeric: true },
];
// Text columns start A→Z; dates and numbers start with the largest value.
const firstDirection = (key: LmiSortKey) => key === 'occupation' || key === 'region' ? 'asc' : 'desc';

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
            <dt>Cập nhật lần cuối</dt><dd>{formatDateTimeVi(item.updatedAt)}</dd>
        </dl>
        <ActionButton tone="neutral" onClick={close}>Đóng</ActionButton>
    </dialog>;
}

export function LmiRecords() {
    const [draft, setDraft] = useState(initial);
    const [filters, setFilters] = useState(initial);
    const [page, setPage] = useState(0);
    const [selected, setSelected] = useState<AdminLmiRecord>();
    const [sort, setSort] = useState<SortState>({ key: 'snapshotDate', direction: 'desc' });
    const sortBy = (key: LmiSortKey) => {
        setPage(0);
        setSort(current => current.key === key
            ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
            : { key, direction: firstDirection(key) });
    };
    const regions = useAdminResource(adminApi.lmiRegions);
    const load = useCallback((signal: AbortSignal) => adminApi.lmiRecords({
        ...filters, snapshotDate: filters.snapshotDate || undefined, page, size: 20, sort: sort.key, direction: sort.direction,
    }, signal), [filters, page, sort]);
    const result = useAdminResource(load);
    return <section className={styles.panel} aria-label="Danh sách bản ghi thị trường">
        <form className={styles.toolbar} onSubmit={e => {
            e.preventDefault();
            setPage(0);
            setFilters({ ...draft, query: draft.query.trim() });
        }}>
            <label className={styles.field}>Tên hoặc mã nghề
                <input type="search" maxLength={200} placeholder="VD: Data Engineer hoặc SOC-15-2052" value={draft.query} onChange={e => setDraft({ ...draft, query: e.target.value })} />
            </label>
            <Select className={styles.field} label="Khu vực" value={draft.region} onChange={value => setDraft({ ...draft, region: value })} options={[{ value: '', label: 'Tất cả khu vực' }, ...(regions.data ?? []).map(region => ({ value: region, label: regionLabel(region) }))]} />
            <DateInput label="Ngày thống kê" value={draft.snapshotDate} onChange={value => setDraft({ ...draft, snapshotDate: value })} />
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
                        <thead><tr>{columns.map(column => {
                            const active = sort.key === column.key;
                            return <th key={column.key} scope="col" className={column.numeric ? styles.num : undefined}
                                aria-sort={active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}>
                                <button type="button" className={styles.sortButton} data-active={active || undefined} onClick={() => sortBy(column.key)}>
                                    {column.label}<span aria-hidden="true">{active ? (sort.direction === 'asc' ? '▲' : '▼') : '↕'}</span>
                                </button>
                            </th>;
                        })}</tr></thead>
                        <tbody>{result.data.content.map(item => <tr key={item.id}>
                            <td><button type="button" className={styles.rowLink} aria-label={`Xem bản ghi #${item.id}: ${item.occupationTitle}`} onClick={() => setSelected(item)}>{item.occupationTitle}</button><small>{item.occupationCode}</small></td>
                            <td className={styles.nowrap}>{regionLabel(item.region)}</td><td className={styles.nowrap}>{snapshotLabel(item.snapshotDate)}</td>
                            <td className={styles.num} data-empty={item.demandScore == null || undefined}>{marketNumber(item.demandScore)}</td><td className={styles.num} data-empty={item.openJobPostingsCount == null || undefined}>{marketNumber(item.openJobPostingsCount)}</td>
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
