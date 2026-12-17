import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import styles from './DashboardPage.module.css';

const QUICK_ACTIONS = [
  {
    to: '/profile',
    title: 'Cập nhật hồ sơ & kỹ năng',
    description: 'Điền nguyện vọng nghề nghiệp và khai báo mức độ thành thạo kỹ năng.',
  },
  {
    to: '/recommendations',
    title: 'Xem Top 10 gợi ý nghề nghiệp',
    description: 'Nhận bảng xếp hạng nghề nghiệp phù hợp theo kỹ năng và nhu cầu thị trường.',
  },
  {
    to: '/occupations',
    title: 'Khám phá danh mục nghề nghiệp',
    description: 'Tra cứu mức lương, kỹ năng yêu cầu và xu hướng tuyển dụng theo khu vực.',
  },
  {
    to: '/profile/saved',
    title: 'Nghề đã lưu',
    description: 'Xem lại danh sách các nghề nghiệp bạn đã đánh dấu quan tâm.',
  },
  {
    to: '/recommendations/history',
    title: 'Lịch sử gợi ý',
    description: 'Theo dõi các lần gợi ý trước đây và kiểm tra lại khoảng cách kỹ năng.',
  },
] as const;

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
          <h3 className={styles.cardHeader}>Lối tắt nhanh</h3>
          <p className={styles.statusText}>
            Hoàn thiện hồ sơ kỹ năng để nhận gợi ý nghề nghiệp cá nhân hóa và theo dõi xu hướng thị trường lao động.
          </p>
          <ul className={styles.quickActionsList}>
            {QUICK_ACTIONS.map((action) => (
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
