import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { getDashboardQuickActions } from './dashboardQuickActions';
import styles from './DashboardPage.module.css';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ROLE_ADMIN';
  const quickActions = getDashboardQuickActions(user?.role);

  return (
    <div className={`container ${styles.dashboardContainer}`}>
      <div className={styles.welcomeBanner}>
        <h1 className={styles.title}>
          {isAdmin ? 'Bảng điều khiển quản trị' : 'Bảng điều khiển ứng viên'}
        </h1>
        <p className={styles.subtitle}>
          Chào mừng trở lại, <strong>{user?.fullName}</strong> ({user?.email})
        </p>
      </div>

      <div className={styles.infoGrid}>
        <div className={styles.infoCard}>
          <h3 className={styles.cardHeader}>Thông tin phiên làm việc</h3>
          <ul className={styles.detailList}>
            <li>
              <span>Mã người dùng (User ID):</span>
              <strong>{user?.id}</strong>
            </li>
            <li>
              <span>Email:</span>
              <strong>{user?.email}</strong>
            </li>
            <li>
              <span>Vai trò bảo mật (Role):</span>
              <span className={styles.roleBadge}>{user?.role}</span>
            </li>
            <li>
              <span>Trạng thái tài khoản:</span>
              <strong>{user?.status || 'ACTIVE'}</strong>
            </li>
          </ul>
        </div>

        <div className={styles.infoCard}>
          <h3 className={styles.cardHeader}>Lối tắt nhanh</h3>
          <p className={styles.statusText}>
            {isAdmin
              ? 'Truy cập nhanh các khu vực quản trị tài khoản, danh mục nghề nghiệp - kỹ năng và dữ liệu thị trường lao động.'
              : 'Hoàn thiện hồ sơ kỹ năng để nhận gợi ý nghề nghiệp cá nhân hóa và theo dõi xu hướng thị trường lao động.'}
          </p>
          <ul className={styles.quickActionsList}>
            {quickActions.map((action) => (
              <li key={action.to}>
                <Link to={action.to} className={styles.quickActionLink}>
                  <span className={styles.quickActionTitle}>{action.title}</span>
                  <span className={styles.quickActionDesc}>{action.description}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
