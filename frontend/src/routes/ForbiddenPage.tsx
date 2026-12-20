import { Link } from 'react-router-dom';
import { Footer } from '../components/layout/Footer';
import { Header } from '../components/layout/Header';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../hooks/useAuth';
import { useIsInsideCandidateLayout } from '../layouts/CandidateLayout';
import layoutStyles from '../layouts/CandidateLayout.module.css';
import '../layouts/candidateV3.css';
import { formatRoleLabel } from '../utils/labels';
import styles from './ErrorPages.module.css';
import { homePathForRole, ROLE_ADMIN } from './roleRouting';

export function ForbiddenPage() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const isInsideCandidateLayout = useIsInsideCandidateLayout();
  const roleLabel = formatRoleLabel(user?.role);
  const homePath = homePathForRole(user?.role);
  const backLabel = user?.role === ROLE_ADMIN ? 'Về trang quản trị' : 'Quay lại bảng điều khiển';

  const content = (
    <section className={styles.page} aria-labelledby="forbidden-title">
      <span className={`${styles.code} ${styles.codeError}`} aria-hidden="true">
        403
      </span>
      <h1 id="forbidden-title">Không có quyền truy cập</h1>
      <p>
        Tài khoản của bạn ({roleLabel}) không có quyền truy cập vào đường dẫn này.
      </p>
      <div className={styles.actions}>
        <Link className={styles.action} to={homePath}>
          {backLabel}
        </Link>
        <Link className={`${styles.action} ${styles.secondary}`} to="/">
          Về trang chủ
        </Link>
      </div>
    </section>
  );

  if (isInsideCandidateLayout) {
    return content;
  }

  return (
    <div className={layoutStyles.layoutWrapper} data-candidate-theme data-theme={theme}>
      <Header />
      <div className="career-public">
        <main className={layoutStyles.mainContent}>{content}</main>
      </div>
      <Footer />
    </div>
  );
}

export default ForbiddenPage;
