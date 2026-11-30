import { useEffect, useRef, useState } from 'react';
import { adminApi, adminError } from './adminApi';
import { ConfirmDialog } from './ConfirmDialog';
import { OccupationSkillsDialog } from './OccupationSkillsDialog';
import { TaxonomyEditDialog } from './TaxonomyEditDialog';
import type { CatalogItem } from './model';
import styles from './Admin.module.css';

type Kind = 'occupation' | 'skill';
const labels = { occupation: 'nghề nghiệp', skill: 'kỹ năng' };

export default function TaxonomyPage() {
    const [kind, setKind] = useState<Kind>('occupation');
    const [query, setQuery] = useState('');
    const [page, setPage] = useState(0);
    const [version, setVersion] = useState(0);
    const [rows, setRows] = useState<CatalogItem[]>([]);
    const [total, setTotal] = useState(0);
    const [pages, setPages] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [edit, setEdit] = useState<{ row?: CatalogItem } | null>(null);
    const [mapping, setMapping] = useState<CatalogItem | null>(null);
    const [deletion, setDeletion] = useState<CatalogItem | null>(null);
    const [deleteError, setDeleteError] = useState('');
    const [deleting, setDeleting] = useState(false);
    const lock = useRef(false);
    const addButton = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setError('');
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
                setRows(items);
                setTotal(count);
                setPages(pageCount);
            } catch (err) {
                if (!controller.signal.aborted) setError(adminError(err));
            } finally {
                if (!controller.signal.aborted) setLoading(false);
            }
        }, 250);
        return () => { window.clearTimeout(timer); controller.abort(); };
    }, [kind, query, page, version]);

    function notify(text: string) {
        setMessage(text);
        setVersion(v => v + 1);
        requestAnimationFrame(() => addButton.current?.focus());
    }

    async function remove() {
        if (!deletion || lock.current) return;
        lock.current = true;
        setDeleting(true);
        setDeleteError('');
        try {
            if (kind === 'occupation') await adminApi.deleteOccupation(deletion.id);
            else await adminApi.deleteSkill(deletion.id);
            setDeletion(null);
            notify(`Đã xóa ${labels[kind]}.`);
        } catch (err) {
            setDeleteError(adminError(err));
        } finally {
            lock.current = false;
            setDeleting(false);
        }
    }

    return (
        <div className={styles.page}>
            <header className={styles.heading}><h1>Nghề nghiệp & kỹ năng</h1></header>
            <section className={styles.panel} aria-label="Danh mục chuẩn hóa">
                <div className={styles.toolbar}>
                    {(['occupation', 'skill'] as const).map(value => (
                        <button key={value} type="button" className={kind === value ? styles.button : styles.secondary}
                            aria-pressed={kind === value}
                            onClick={() => { setKind(value); setPage(0); setQuery(''); setMessage(''); }}>
                            {value === 'occupation' ? 'Nghề nghiệp' : 'Kỹ năng'}
                        </button>
                    ))}
                    <label className={styles.field}>Tìm kiếm
                        <input value={query} onChange={e => { setQuery(e.target.value); setPage(0); }} />
                    </label>
                    <button type="button" className={styles.secondary}
                        onClick={() => setVersion(v => v + 1)}>Tải lại</button>
                    <button ref={addButton} type="button" className={styles.button}
                        onClick={() => { setMessage(''); setEdit({}); }}>Thêm {labels[kind]}</button>
                </div>
                {message && <p className={styles.success} role="status">{message}</p>}
                {loading && <p role="status">Đang tải…</p>}
                {!loading && error && <p role="alert" className={styles.error}>{error}</p>}
                {!loading && !error && (rows.length ? (
                    <>
                        <div className={styles.tableWrap} tabIndex={0} role="region" aria-label="Bảng danh mục">
                            <table className={styles.table}>
                                <thead><tr><th>Mã</th><th>Tên</th><th>Nhóm</th><th>Thao tác</th></tr></thead>
                                <tbody>{rows.map(row => (
                                    <tr key={row.id}>
                                        <td>{row.code}</td><td>{row.label}</td><td>{row.group ?? '—'}</td>
                                        <td><div className={styles.actions}>
                                            <button type="button" className={styles.secondary}
                                                onClick={() => { setMessage(''); setEdit({ row }); }}>Sửa</button>
                                            {kind === 'occupation' && (
                                                <button type="button" className={styles.secondary}
                                                    onClick={() => setMapping(row)}>Gán kỹ năng</button>
                                            )}
                                            <button type="button" className={styles.secondary}
                                                onClick={() => {
                                                    setMessage('');
                                                    setDeleteError('');
                                                    setDeletion(row);
                                                }}>Xóa</button>
                                        </div></td>
                                    </tr>
                                ))}</tbody>
                            </table>
                        </div>
                        <div className={styles.pager}>
                            <button type="button" className={styles.secondary} disabled={page === 0}
                                onClick={() => setPage(p => p - 1)}>Trước</button>
                            <span>Trang {page + 1}/{pages} · {total} mục</span>
                            <button type="button" className={styles.secondary} disabled={page + 1 >= pages}
                                onClick={() => setPage(p => p + 1)}>Sau</button>
                        </div>
                    </>
                ) : <p>Không tìm thấy dữ liệu.</p>)}
            </section>
            {edit && (
                <TaxonomyEditDialog kind={kind} row={edit.row} onClose={() => setEdit(null)}
                    onSaved={() => { setEdit(null); notify(`Đã lưu ${labels[kind]}.`); }} />
            )}
            {mapping && <OccupationSkillsDialog occupation={mapping} onClose={() => setMapping(null)} />}
            {deletion && (
                <ConfirmDialog title={`Xóa ${labels[kind]}`}
                    prompt={`Xóa “${deletion.label}” và dữ liệu liên quan?`}
                    busy={deleting} error={deleteError} onCancel={() => setDeletion(null)}
                    onConfirm={() => void remove()} />
            )}
        </div>
    );
}
