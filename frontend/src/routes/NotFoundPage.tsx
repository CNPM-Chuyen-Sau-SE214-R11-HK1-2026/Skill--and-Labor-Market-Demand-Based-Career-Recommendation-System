import { Link } from 'react-router-dom';
import styles from './ErrorPages.module.css';

export function NotFoundPage() {
  return <section className={styles.page} aria-labelledby="not-found-title">
    <span className={styles.code} aria-hidden="true">404</span>
    <h1 id="not-found-title">Không tìm thấy trang bạn cần</h1>
    <p>Đường dẫn có thể đã thay đổi hoặc không còn tồn tại. Hãy tiếp tục khám phá nghề nghiệp phù hợp với bạn.</p>
    <div className={styles.actions}>
      <Link className={styles.action} to="/occupations">Khám phá nghề</Link>
      <Link className={`${styles.action} ${styles.secondary}`} to="/">Về trang chủ</Link>
    </div>
  </section>;
}
