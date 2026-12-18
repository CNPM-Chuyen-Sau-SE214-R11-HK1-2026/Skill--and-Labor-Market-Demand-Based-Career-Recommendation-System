import React from 'react';
import { useAuth } from '../../hooks/useAuth';
import styles from './DashboardPage.module.css';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();

  return (
    <div className={`container ${styles.dashboardContainer}`}>
      <div className={styles.welcomeBanner}>
        <h1 className={styles.title}>Bảng điều khiển ứng viên</h1>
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
          <h3 className={styles.cardHeader}>Bắt đầu khám phá nghề nghiệp</h3>
          <p className={styles.statusText}>
            Hoàn thiện hồ sơ và kỹ năng để nhận gợi ý nghề nghiệp phù hợp.
          </p>
          <div className={styles.roadmapBox}>
            <p className={styles.roadmapTitle}>Các bước bạn có thể thực hiện:</p>
            <ul className={styles.roadmapList}>
              <li>Cập nhật hồ sơ và kỹ năng cá nhân.</li>
              <li>Khám phá và lưu các nghề bạn quan tâm.</li>
              <li>Xem gợi ý, khoảng cách kỹ năng và so sánh nghề.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
