import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { adminApi, adminError } from './adminApi';
import { ConfirmDialog } from './ConfirmDialog';
import type { AdminUser, Stats } from './model';
import type { PageResponse } from '../occupations/types/occupation.types';
import styles from './Admin.module.css';

const metrics: [keyof Stats, string][] = [
    ['totalUsers', 'Tài khoản'], ['totalProfiles', 'Hồ sơ'],
    ['totalOccupations', 'Nghề nghiệp'], ['totalSkills', 'Kỹ năng'],
    ['totalLmiRecords', 'Bản ghi LMI'], ['totalRecommendationLogs', 'Lượt gợi ý'],
];
const roleName = { ROLE_ADMIN: 'Quản trị', ROLE_CANDIDATE: 'Ứng viên' };
type Change = { kind: 'status' | 'role'; target: AdminUser };

export default function UsersPage() {
    const { user } = useAuth();
    const [email, setEmail] = useState('');
    const [role, setRole] = useState('');
    const [active, setActive] = useState('');
    const [page, setPage] = useState(0);
    const [version, setVersion] = useState(0);
    const [data, setData] = useState<PageResponse<AdminUser> | null>(null);
    const [stats, setStats] = useState<Stats | null>(null);
    const [statsError, setStatsError] = useState('');
    const [error, setError] = useState('');
    const [actionError, setActionError] = useState('');
    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [change, setChange] = useState<Change | null>(null);
    const lock = useRef(false);
    const reloadButton = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setError('');
        const timer = window.setTimeout(async () => {
            try {
                const response = await adminApi.users({
                    email: email.trim() || undefined,
                    role: role || undefined,
                    active: active === '' ? undefined : active === 'true',
                    page, size: 10,
                }, controller.signal);
                if (controller.signal.aborted) return;
                if (page > 0 && response.content.length === 0) {
                    setPage(Math.max(0, response.totalPages - 1));
                    return;
                }
                setData(response);
            } catch (err) {
                if (!controller.signal.aborted) setError(adminError(err));
            } finally {
                if (!controller.signal.aborted) setLoading(false);
            }
        }, 250);
        return () => { window.clearTimeout(timer); controller.abort(); };
    }, [email, role, active, page, version]);

    useEffect(() => {
        const controller = new AbortController();
        setStatsError('');
        adminApi.stats(controller.signal)
            .then(response => { if (!controller.signal.aborted) setStats(response); })
            .catch(err => { if (!controller.signal.aborted) setStatsError(adminError(err)); });
        return () => controller.abort();
    }, [version]);

    const oppositeRole = (target: AdminUser) => target.role === 'ROLE_ADMIN' ? 'ROLE_CANDIDATE' : 'ROLE_ADMIN';

    function ask(target: AdminUser, kind: Change['kind']) {
        if (target.id === user?.id) return;
        setMessage('');
        setActionError('');
        setChange({ kind, target });
    }

    async function submitChange() {
        if (!change || lock.current || change.target.id === user?.id) return;
        const { target, kind } = change;
        lock.current = true;
        setBusy(true);
        setActionError('');
        try {
            if (kind === 'status') await adminApi.status(target.id, !target.active);
            else await adminApi.role(target.id, oppositeRole(target));
            setChange(null);
            setMessage(kind === 'role' ? 'Đã cập nhật vai trò.' : 'Đã cập nhật trạng thái.');
            setVersion(v => v + 1);
            requestAnimationFrame(() => reloadButton.current?.focus());
        } catch (err) {
            setActionError(adminError(err));
        } finally {
            lock.current = false;
            setBusy(false);
        }
    }

    return (
        <div className={styles.page}>
            <header className={styles.heading}><h1>Người dùng & thống kê</h1></header>
            <div className={styles.grid}>
                {metrics.map(([key, label]) => (
                    <div key={key} className={styles.metric}>
                        <span>{label}</span><strong>{stats?.[key]?.toLocaleString('vi-VN') ?? '—'}</strong>
                    </div>
                ))}
            </div>
            {statsError && <p role="alert" className={styles.error}>Thống kê hệ thống. {statsError}</p>}
            <section className={styles.panel} aria-label="Danh sách tài khoản">
                <div className={styles.toolbar}>
                    <label className={styles.field}>Email
                        <input value={email} onChange={e => { setEmail(e.target.value); setPage(0); }} />
                    </label>
                    <label className={styles.field}>Vai trò
                        <select value={role} onChange={e => { setRole(e.target.value); setPage(0); }}>
                            <option value="">Tất cả</option>
                            <option value="ROLE_ADMIN">Quản trị</option>
                            <option value="ROLE_CANDIDATE">Ứng viên</option>
                        </select>
                    </label>
                    <label className={styles.field}>Trạng thái
                        <select value={active} onChange={e => { setActive(e.target.value); setPage(0); }}>
                            <option value="">Tất cả</option>
                            <option value="true">Hoạt động</option>
                            <option value="false">Vô hiệu hóa</option>
                        </select>
                    </label>
                    <button ref={reloadButton} type="button" className={styles.secondary}
                        onClick={() => setVersion(v => v + 1)}>Tải lại</button>
                </div>
                {message && <p className={styles.success} role="status">{message}</p>}
                {loading && <p role="status">Đang tải…</p>}
                {!loading && error && <p className={styles.error} role="alert">{error}</p>}
                {!loading && !error && data && (
                    data.content.length ? (
                        <>
                            <div className={styles.tableWrap} tabIndex={0} role="region" aria-label="Bảng tài khoản">
                                <table className={styles.table}>
                                    <thead><tr><th>Họ tên / Email</th><th>Vai trò</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
                                    <tbody>{data.content.map(target => (
                                        <tr key={target.id}>
                                            <td><strong>{target.fullName}</strong><br />{target.email}</td>
                                            <td>{roleName[target.role]}</td>
                                            <td>{target.active ? 'Hoạt động' : 'Vô hiệu hóa'}</td>
                                            <td>{target.id === user?.id ? 'Tài khoản của bạn' : (
                                                <div className={styles.actions}>
                                                    <button type="button" className={styles.secondary}
                                                        onClick={() => ask(target, 'status')}>
                                                        {target.active ? 'Vô hiệu hóa' : 'Kích hoạt'}
                                                    </button>
                                                    <button type="button" className={styles.secondary}
                                                        onClick={() => ask(target, 'role')}>Đổi vai trò</button>
                                                </div>
                                            )}</td>
                                        </tr>
                                    ))}</tbody>
                                </table>
                            </div>
                            <div className={styles.pager}>
                                <button type="button" className={styles.secondary} disabled={page === 0}
                                    onClick={() => setPage(p => p - 1)}>Trước</button>
                                <span>Trang {page + 1}/{data.totalPages} · {data.totalElements} tài khoản</span>
                                <button type="button" className={styles.secondary} disabled={data.last}
                                    onClick={() => setPage(p => p + 1)}>Sau</button>
                            </div>
                        </>
                    ) : <p>Không có tài khoản phù hợp.</p>
                )}
            </section>
            {change && (
                <ConfirmDialog title={change.kind === 'role' ? 'Đổi vai trò' : 'Đổi trạng thái tài khoản'}
                    prompt={change.kind === 'role'
                        ? `Chuyển ${change.target.email} sang vai trò ${roleName[oppositeRole(change.target)]}?`
                        : `${change.target.active ? 'Vô hiệu hóa' : 'Kích hoạt'} ${change.target.email}?`}
                    busy={busy} error={actionError} onCancel={() => setChange(null)}
                    onConfirm={() => void submitChange()} />
            )}
        </div>
    );
}
