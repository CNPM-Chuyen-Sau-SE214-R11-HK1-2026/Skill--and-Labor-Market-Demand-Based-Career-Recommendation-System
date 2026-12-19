import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useAdminPreferences } from './AdminPreferencesContext';
import { refreshIntervals } from './adminPreferences';
import { adminApi } from './adminApi';
import { useAdminResource } from './useAdminResource';
import { ActionButton, OperationNotice } from './AdminActions';
import styles from './Admin.module.css';

export default function AdminSettingsPage() {
    const { user } = useAuth();
    const { preferences, setPreferences } = useAdminPreferences();
    const { hash } = useLocation();
    const profile = useRef<HTMLHeadingElement>(null);
    const health = useAdminResource(adminApi.backendHealth);

    useEffect(() => {
        if (hash === '#ho-so') profile.current?.focus();
    }, [hash]);

    return <div className={styles.page}>
        <header className={styles.heading}><h1>Cài đặt cá nhân</h1></header>
        <section className={styles.panel} aria-labelledby="ho-so">
            <h2 ref={profile} tabIndex={-1} id="ho-so" className={styles.sectionTitle}>Thông tin tài khoản</h2>
            <dl className={styles.auditDetails}>
                <dt>Họ và tên</dt><dd>{user?.fullName || 'Chưa có thông tin'}</dd>
                <dt>Email</dt><dd>{user?.email || 'Chưa có thông tin'}</dd>
                <dt>Vai trò</dt><dd>Quản trị viên</dd>
            </dl>
        </section>
        <section className={styles.panel} aria-labelledby="admin-display-preferences">
            <h2 id="admin-display-preferences" className={styles.sectionTitle}>Hiển thị và làm mới</h2>
            <p className={styles.muted}>Các tùy chọn có hiệu lực ngay và được lưu theo tài khoản trên trình duyệt này.</p>
            <div className={styles.settingsFields}>
                <label className={styles.field}>Thanh điều hướng
                    <select value={String(preferences.collapsed)} onChange={e => {
                        const collapsed = e.target.value === 'true';
                        setPreferences(value => ({ ...value, collapsed }));
                    }}><option value="false">Mở rộng</option><option value="true">Thu gọn</option></select>
                </label>
                <label className={styles.field}>Mật độ bảng
                    <select value={preferences.density} onChange={e => {
                        const density = e.target.value === 'compact' ? 'compact' : 'comfortable';
                        setPreferences(value => ({ ...value, density }));
                    }}><option value="comfortable">Tiêu chuẩn</option><option value="compact">Gọn</option></select>
                </label>
                <label className={styles.field}>Hiệu ứng chuyển động
                    <select value={String(preferences.reducedMotion)} onChange={e => {
                        const reducedMotion = e.target.value === 'true';
                        setPreferences(value => ({ ...value, reducedMotion }));
                    }}><option value="false">Theo thiết bị</option><option value="true">Giảm chuyển động</option></select>
                </label>
                <label className={styles.field}>Tự làm mới tổng quan
                    <select value={preferences.refreshSeconds} onChange={e => {
                        const refreshSeconds = refreshIntervals.find(seconds => seconds === Number(e.target.value));
                        if (refreshSeconds !== undefined) setPreferences(value => ({ ...value, refreshSeconds }));
                    }}>{refreshIntervals.map(seconds => <option key={seconds} value={seconds}>{seconds ? `Mỗi ${seconds} giây` : 'Tắt'}</option>)}</select>
                </label>
            </div>
        </section>
        <section className={styles.panel} aria-labelledby="admin-service-health">
            <h2 id="admin-service-health" className={styles.sectionTitle}>Phản hồi của máy chủ API</h2>
            <p className={styles.muted}>Kiểm tra phản hồi của điểm liveness khi mở trang hoặc khi bấm kiểm tra lại.</p>
            {health.loading && <p role="status">Đang kiểm tra…</p>}
            {health.data && <p role="status">{health.data.status === 'UP' ? 'Máy chủ API phản hồi.' : 'Máy chủ API báo trạng thái khác UP.'}</p>}
            {health.error && <OperationNotice tone="error">Chưa xác nhận được phản hồi của máy chủ. {health.error}</OperationNotice>}
            <ActionButton tone="neutral" disabled={health.loading} onClick={health.retry}>Kiểm tra lại</ActionButton>
        </section>
    </div>;
}
