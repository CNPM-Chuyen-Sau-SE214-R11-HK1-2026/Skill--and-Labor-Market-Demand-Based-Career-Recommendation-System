import { useEffect, useRef, useState } from 'react';
import { Select } from '../../components/common/Select';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../context/ThemeContext';
import { useAdminPreferences } from './AdminPreferencesContext';
import { refreshIntervals } from './adminPreferences';
import { adminApi } from './adminApi';
import { useAdminResource } from './useAdminResource';
import { ActionButton } from './AdminActions';
import styles from './Admin.module.css';

export default function AdminSettingsPage() {
    const { user } = useAuth();
    const { preferences, setPreferences } = useAdminPreferences();
    const { theme, toggleTheme } = useTheme();
    const { hash } = useLocation();
    const profile = useRef<HTMLHeadingElement>(null);
    const health = useAdminResource(adminApi.backendHealth);
    const [checkedAt, setCheckedAt] = useState<Date>();
    useEffect(() => {
        if (!health.loading) setCheckedAt(new Date());
    }, [health.loading]);
    const healthTone = health.loading ? 'checking' : health.error ? 'down' : health.data?.status === 'UP' ? 'up' : 'warn';
    const healthLabel = { checking: 'Đang kiểm tra…', up: 'Hoạt động', warn: 'Bất thường', down: 'Không phản hồi' }[healthTone];
    const healthDetail = health.error ? `Chưa xác nhận được phản hồi. ${health.error}`
        : health.data && health.data.status !== 'UP' ? `Máy chủ báo trạng thái ${health.data.status}.`
            : 'Tự kiểm tra khi mở trang.';

    useEffect(() => {
        if (hash === '#ho-so') profile.current?.focus();
    }, [hash]);

    return <div className={styles.page}>
        <header className={styles.heading}><h1>Cài đặt cá nhân</h1><p>Tùy chỉnh giao diện quản trị trên trình duyệt này.</p></header>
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
                <Select className={styles.field} label="Giao diện" value={theme} onChange={value => { if (value !== theme) toggleTheme(); }}
                    options={[{ value: 'light', label: 'Sáng' }, { value: 'dark', label: 'Tối' }]} />
                <Select className={styles.field} label="Thanh bên" value={String(preferences.collapsed)} onChange={value => {
                        const collapsed = value === 'true';
                        setPreferences(current => ({ ...current, collapsed }));
                    }} options={[{ value: 'false', label: 'Ghim mở rộng' }, { value: 'true', label: 'Tự thu gọn' }]} />
                <Select className={styles.field} label="Mật độ bảng" value={preferences.density} onChange={value => {
                        const density = value === 'compact' ? 'compact' : 'comfortable';
                        setPreferences(current => ({ ...current, density }));
                    }} options={[{ value: 'comfortable', label: 'Tiêu chuẩn' }, { value: 'compact', label: 'Gọn' }]} />
                <Select className={styles.field} label="Hiệu ứng chuyển động" value={String(preferences.reducedMotion)} onChange={value => {
                        const reducedMotion = value === 'true';
                        setPreferences(current => ({ ...current, reducedMotion }));
                    }} options={[{ value: 'false', label: 'Theo thiết bị' }, { value: 'true', label: 'Giảm chuyển động' }]} />
                <Select className={styles.field} label="Tự làm mới tổng quan" value={String(preferences.refreshSeconds)} onChange={value => {
                        const refreshSeconds = refreshIntervals.find(seconds => seconds === Number(value));
                        if (refreshSeconds !== undefined) setPreferences(current => ({ ...current, refreshSeconds }));
                    }} options={refreshIntervals.map(seconds => ({ value: String(seconds), label: seconds ? `Mỗi ${seconds} giây` : 'Tắt' }))} />
            </div>
        </section>
        <section className={styles.panel} aria-labelledby="admin-service-health">
            <div className={styles.healthRow}>
                <span className={styles.healthDot} data-tone={healthTone} aria-hidden="true" />
                <div className={styles.healthText}>
                    <h2 id="admin-service-health">Máy chủ API</h2>
                    <p>{healthDetail}</p>
                </div>
                <div className={styles.healthMeta} role="status">
                    <span className={styles.healthBadge} data-tone={healthTone}>{healthLabel}</span>
                    {checkedAt && !health.loading && <small>Kiểm tra lúc {checkedAt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</small>}
                </div>
                <ActionButton tone="neutral" className={styles.healthButton} disabled={health.loading} onClick={health.retry}>Kiểm tra lại</ActionButton>
            </div>
        </section>
    </div>;
}
