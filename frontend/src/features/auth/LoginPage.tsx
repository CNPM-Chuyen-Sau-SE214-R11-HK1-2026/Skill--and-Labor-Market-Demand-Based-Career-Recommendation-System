import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../../hooks/useAuth';
import { resolvePostLoginPath } from '../../routes/roleRouting';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import type { ApiErrorResponse } from '../../types/api';
import { LOGIN_NOTICE_KEY } from './loginNotice';
import styles from './LoginPage.module.css';

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [notice] = useState(() => sessionStorage.getItem(LOGIN_NOTICE_KEY));
  useEffect(() => { sessionStorage.removeItem(LOGIN_NOTICE_KEY); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Client-side validation
    if (!email.trim()) {
      setErrorMessage('Vui lòng nhập địa chỉ email');
      return;
    }

    if (!password) {
      setErrorMessage('Vui lòng nhập mật khẩu');
      return;
    }

    setIsSubmitting(true);

    try {
      const loggedInUser = await login({ email: email.trim(), password });
      navigate(resolvePostLoginPath(loggedInUser.role, location.state), { replace: true });
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        const errorData = err.response?.data as ApiErrorResponse | undefined;
        if (err.response?.status === 401) {
          setErrorMessage(errorData?.message || 'Email hoặc mật khẩu không chính xác');
        } else if (errorData?.message) {
          setErrorMessage(errorData.message);
        } else {
          setErrorMessage('Không thể kết nối đến máy chủ. Vui lòng thử lại sau.');
        }
      } else if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Đã xảy ra lỗi không xác định');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.authScene}>
      <div className={styles.authCopy}>
        <span className={styles.authKicker}>CHÀO MỪNG TRỞ LẠI · CAREERREC</span>
        <h2 className={styles.authCopyHeading}>
          Hiểu kỹ năng.
          <br />
          <em>Chọn đúng hướng đi.</em>
        </h2>
        <p className={styles.authLead}>
          Đăng nhập để tiếp tục cập nhật hồ sơ kỹ năng, xem Top 10 gợi ý nghề nghiệp, so sánh các lựa chọn và theo dõi nghề đã lưu.
        </p>
        <ul className={styles.authPoints}>
          <li>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>
            Gợi ý Top 10 cập nhật tức thì theo hồ sơ kỹ năng
          </li>
          <li>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>
            So sánh song song 2–4 nghề với dữ liệu LMI thực tế
          </li>
          <li>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>
            Lưu nghề quan tâm và lịch sử gợi ý riêng theo tài khoản
          </li>
        </ul>
      </div>

      <div className={styles.authCardShell}>
        <div className={styles.authCard}>
          <div className={styles.authHeader}>
            <span className={styles.authEyebrow}>CAREERREC AUTH</span>
            <h1 className={styles.authTitle}>Đăng nhập tài khoản</h1>
            <p className={styles.authSubtitle}>
              Hệ thống gợi ý nghề nghiệp dựa trên kỹ năng &amp; nhu cầu thị trường
            </p>
          </div>

          {!errorMessage && notice && <Alert type="success" message={notice} />}
          {errorMessage && <Alert type="error" message={errorMessage} />}

          <form onSubmit={handleSubmit} noValidate>
            <Input
              label="Email"
              type="email"
              placeholder="candidate@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isSubmitting}
              required
              autoComplete="email"
            />

            <Input
              label="Mật khẩu"
              type="password"
              placeholder="Nhập mật khẩu..."
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isSubmitting}
              required
              autoComplete="current-password"
            />

            <Button type="submit" variant="primary" isLoading={isSubmitting} className={styles.submitBtn}>
              Đăng nhập
            </Button>
          </form>

          <div className={styles.authFooter}>
            <p><Link to="/forgot-password">Quên mật khẩu?</Link> · <Link to="/verify">Xác minh email</Link></p>
            <p>
              Chưa có tài khoản?{' '}
              <Link to="/register" state={location.state} className={styles.link}>
                Đăng ký ngay
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
