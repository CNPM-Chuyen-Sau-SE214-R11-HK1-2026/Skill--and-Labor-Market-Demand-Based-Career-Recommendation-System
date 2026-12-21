import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { adminApi, adminError } from './adminApi';
import { ConfirmDialog } from './ConfirmDialog';
import { ActionButton, OperationNotice } from './AdminActions';
import { mutationFeedback } from './mutationFeedback';
import { OccupationSkillsDialog } from './OccupationSkillsDialog';
import { TaxonomyEditDialog } from './TaxonomyEditDialog';
import { taxonomyRequestKey, currentResult, deleteCatalogItem, type CatalogKind as Kind } from './adminReadScope';
import type { CatalogItem } from './model';
import styles from './Admin.module.css';

const labels = { occupation: 'nghề nghiệp', skill: 'kỹ năng' };

export default function TaxonomyPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const kind: Kind = searchParams.get('tab') === 'skills' ? 'skill' : 'occupation';
    const routeQuery = searchParams.get('q') ?? '';
    const routeKey = useLocation().key;
    const [filters, setFilters] = useState({ routeKey, query: routeQuery, page: 0 });
    const { query, page } = filters.routeKey === routeKey ? filters : { query: routeQuery, page: 0 };
    const setPage = (value: number) => setFilters({ routeKey, query, page: value });
    const [version, setVersion] = useState(0);
    const key = taxonomyRequestKey(kind, query, page, version, routeKey);
    const [result, setResult] = useState<{ key: string; rows: CatalogItem[]; total: number; pages: number; error?: string }>();
    const visibleResult = currentResult(result, key);
    const { rows, total, pages, error } = visibleResult ?? { rows: [], total: 0, pages: 0, error: undefined };
    const loading = !visibleResult;
    const [message, setMessage] = useState('');
    const [edit, setEdit] = useState<{ kind: Kind; row?: CatalogItem } | null>(null);
    const [mapping, setMapping] = useState<CatalogItem | null>(null);
    const [created, setCreated] = useState<CatalogItem | null>(null);
    const [deletion, setDeletion] = useState<{ kind: Kind; row: CatalogItem } | null>(null);
    const [deleteError, setDeleteError] = useState('');
    const [deleting, setDeleting] = useState(false);
    const lock = useRef(false);
    const addButton = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        const controller = new AbortController();
        const timer = window.setTimeout(async () => {
            try {
                let items: CatalogItem[];
                let count: number;
                let pageCount: number;

                if (kind === 'occupation') {
                    const data = await adminApi.occupations(query.trim(), page, controller.signal);
                    items = data.content.map(x => ({ id: x.id, code: x.code, label: x.title, group: x.groupName }));
                    count = data.totalElements;
                    pageCount = data.totalPages;
                } else {
                    const data = await adminApi.skills(controller.signal);
                    const keyword = query.trim().toLocaleLowerCase('vi');
                    const all = data.filter(x => `${x.code} ${x.name}`.toLocaleLowerCase('vi').includes(keyword))
                        .sort((a, b) => a.name.localeCompare(b.name, 'vi') || a.id - b.id);
                    items = all.slice(page * 10, page * 10 + 10)
                        .map(x => ({ id: x.id, code: x.code, label: x.name, group: x.categoryName }));
                    count = all.length;
                    pageCount = Math.ceil(count / 10);
                }
                if (controller.signal.aborted) return;
                if (page > 0 && items.length === 0) {
                    setPage(Math.max(0, pageCount - 1));
                    return;
                }
                setResult({ key, rows: items, total: count, pages: pageCount });
            } catch (err) {
                if (!controller.signal.aborted) setResult({ key, rows: [], total: 0, pages: 0, error: adminError(err) });
            }
        }, 250);
        return () => { window.clearTimeout(timer); controller.abort(); };
    }, [key, kind, query, page]);

    function notify(text: string) {
        setMessage(text);
        setVersion(v => v + 1);
        requestAnimationFrame(() => addButton.current?.focus());
    }

    async function remove() {
        if (!deletion || lock.current) return;
        const target = `${labels[deletion.kind]} “${deletion.row.label}” (${deletion.row.code})`;
        lock.current = true;
        setDeleting(true);
        setDeleteError('');
        try {
            await deleteCatalogItem(adminApi, deletion.kind, deletion.row.id);
            setDeletion(null);
            notify(`Đã xóa ${target}.`);
        } catch (err) {
            setDeleteError(mutationFeedback(`xóa ${target}`, err, adminError(err)));
        } finally {
            lock.current = false;
            setDeleting(false);
        }
    }

    return (
        <div className={styles.page}>
            <header className={styles.heading}><h1>Nghề nghiệp & kỹ năng</h1><p>Quản lý danh mục nghề chuẩn, kỹ năng và liên kết kỹ năng theo nghề.</p></header>
            {created && <section className={styles.panel} aria-label="Các bước sau khi tạo nghề">
                <h2>Đã tạo {created.label} ({created.code})</h2>
                <p>Nghề đã được lưu. Gán kỹ năng và thêm LMI là tùy chọn; lỗi ở bước sau không yêu cầu tạo lại nghề.</p>
                <div className={styles.toolbar}>
                    <ActionButton onClick={() => setMapping(created)}>Gán kỹ năng</ActionButton>
                    <Link to={`/admin/lmi?tab=import&occupationCode=${encodeURIComponent(created.code)}`}>Thêm LMI</Link>
                    <Link to={`/occupations/${created.id}`}>Xem chi tiết nghề</Link>
                    <ActionButton onClick={() => setCreated(null)}>Đóng hướng dẫn</ActionButton>
                </div>
            </section>}
            <section className={styles.panel} aria-label="Danh mục chuẩn hóa">
                <div className={styles.toolbar}>
                    <div className={styles.segmented} role="group" aria-label="Loại danh mục">
                    {(['occupation', 'skill'] as const).map(value => (
                        <button key={value} type="button"
                            aria-pressed={kind === value}
                            onClick={() => { if (value !== kind) { setFilters({ routeKey: '', query: '', page: 0 }); setSearchParams(value === 'skill' ? { tab: 'skills' } : {}); setMessage(''); } }}>
                            {value === 'occupation' ? 'Nghề nghiệp' : 'Kỹ năng'}
                        </button>
                    ))}
                    </div>
                    <label className={styles.field}>Tìm kiếm
                        <input type="search" value={query} placeholder={kind === 'occupation' ? 'VD: Data Engineer hoặc SOC-15-2052' : 'VD: Python hoặc SQL'} onChange={e => { setFilters({ routeKey, query: e.target.value, page: 0 }); }} />
                    </label>
                    <button type="button" className={styles.secondary}
                        onClick={() => setVersion(v => v + 1)}>Tải lại</button>
                    <button ref={addButton} type="button" className={styles.button}
                        onClick={() => { setMessage(''); setEdit({ kind }); }}>Thêm {labels[kind]}</button>
                </div>
                {kind === 'skill' && <p className={styles.muted}>Tìm kiếm và phân trang kỹ năng được thực hiện trên danh mục đã tải về.</p>}
                <OperationNotice tone="success">{message}</OperationNotice>
                {loading && <p role="status">Đang tải…</p>}
                {!loading && error && <p role="alert" className={styles.error}>{error}</p>}
                {!loading && !error && (rows.length ? (
                    <>
                        <div className={styles.tableWrap} tabIndex={0} role="region" aria-label="Bảng danh mục">
                            <table className={styles.table}>
                                <thead><tr><th>Mã</th><th>Tên</th><th>Nhóm</th><th className={styles.actionsCell}>Thao tác</th></tr></thead>
                                <tbody>{rows.map(row => (
                                    <tr key={row.id}>
                                        <td className={styles.code}>{row.code}</td><td><strong>{row.label}</strong></td><td className={styles.mutedCell}>{row.group ?? '—'}</td>
                                        <td className={styles.actionsCell}><div className={styles.rowActions}>
                                            <ActionButton tone="edit"
                                                onClick={() => { setMessage(''); setEdit({ kind, row }); }}>Sửa</ActionButton>
                                            {kind === 'occupation' && (
                                                <ActionButton tone="edit" onClick={() => setMapping(row)}>Gán kỹ năng</ActionButton>
                                            )}
                                            <ActionButton tone="destructive"
                                                onClick={() => {
                                                    setMessage('');
                                                    setDeleteError('');
                                                    setDeletion({ kind, row });
                                                }}>Xóa</ActionButton>
                                        </div></td>
                                    </tr>
                                ))}</tbody>
                            </table>
                        </div>
                        <div className={styles.pager}>
                            <button type="button" className={styles.secondary} disabled={page === 0}
                                onClick={() => setPage(page - 1)}>Trước</button>
                            <span>Trang {page + 1}/{pages} · {total} mục</span>
                            <button type="button" className={styles.secondary} disabled={page + 1 >= pages}
                                onClick={() => setPage(page + 1)}>Sau</button>
                        </div>
                    </>
                ) : <p>Không tìm thấy dữ liệu.</p>)}
            </section>
            {edit && (
                <TaxonomyEditDialog kind={edit.kind} row={edit.row} onClose={() => setEdit(null)}
                    onSaved={(label, code, id) => {
                        if (edit.kind === 'occupation' && !edit.row && id) setCreated({ id, code, label, group: null });
                        setEdit(null);
                        notify(`Đã ${edit.row ? 'cập nhật' : 'tạo'} ${labels[edit.kind]} “${label}” (${code}).`);
                    }} />
            )}
            {mapping && <OccupationSkillsDialog occupation={mapping} onClose={() => setMapping(null)} />}
            {deletion && (
                <ConfirmDialog title={`Xóa ${labels[deletion.kind]}`} tone="destructive"
                    prompt={deletion.kind === 'occupation'
                        ? `Xóa nghề nghiệp “${deletion.row.label}” (${deletion.row.code})? Chỉ xóa được nghề chưa có dữ liệu phụ thuộc.`
                        : `Xóa kỹ năng “${deletion.row.label}” (${deletion.row.code})? Chỉ xóa được kỹ năng chưa có dữ liệu phụ thuộc.`}
                    busy={deleting} error={deleteError} onCancel={() => setDeletion(null)}
                    onConfirm={() => void remove()} />
            )}
        </div>
    );
}
