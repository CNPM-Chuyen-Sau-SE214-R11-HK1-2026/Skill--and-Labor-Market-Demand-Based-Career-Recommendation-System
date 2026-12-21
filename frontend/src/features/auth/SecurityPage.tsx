import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { apiClient } from '../../api/client';
import { Alert } from '../../components/common/Alert';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { OtpInput } from '../../components/common/OtpInput';
import { useAuth } from '../../hooks/useAuth';
import type { ApiErrorResponse } from '../../types/api';
import { LOGIN_NOTICE_KEY } from './loginNotice';
import styles from './SecurityPage.module.css';

const MIN_LENGTH = 8;
const MAX_LENGTH = 64;
const OTP_LENGTH = 8;

function apiMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as ApiErrorResponse | undefined;
    if (data?.message) return data.message;
  }
  return fallback;
}

function validateNewPassword(password: string, repeat: string): string | null {
  if (password.length < MIN_LENGTH || password.length > MAX_LENGTH) {
    return `Mật khẩu mới cần từ ${MIN_LENGTH} đến ${MAX_LENGTH} ký tự.`;
  }
  if (password !== repeat) return 'Hai mật khẩu mới chưa khớp.';
  return null;
}

/** Signs the user out after a password change, because every earlier token is now invalid. */
function useFinish() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  return () => {
    // Route guards redirect as soon as the session ends, so the notice travels via sessionStorage.
    sessionStorage.setItem(LOGIN_NOTICE_KEY, 'Đã đổi mật khẩu. Hãy đăng nhập lại bằng mật khẩu mới.');
    logout();
    navigate('/login', { replace: true });
  };
}

function ChangePasswordForm() {
  const finish = useFinish();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const currentPassword = String(form.get('current') ?? '');
    const newPassword = String(form.get('password') ?? '');
    const invalid = validateNewPassword(newPassword, String(form.get('repeat') ?? ''));
    if (invalid) { setError(invalid); return; }
    if (newPassword === currentPassword) { setError('Mật khẩu mới phải khác mật khẩu hiện tại.'); return; }
    setError('');
    setBusy(true);
    try {
      await apiClient.post('/auth/password', { currentPassword, newPassword });
      finish();
    } catch (cause) {
      setError(apiMessage(cause, 'Chưa đổi được mật khẩu. Vui lòng thử lại.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.card} aria-labelledby="change-password-title">
      <header>
        <h2 id="change-password-title">Đổi mật khẩu</h2>
        <p>Nhập mật khẩu hiện tại để xác nhận. Sau khi đổi, bạn sẽ đăng nhập lại trên mọi thiết bị.</p>
      </header>
      <form onSubmit={submit} noValidate>
        <Input label="Mật khẩu hiện tại" id="security-current" name="current" type="password" required autoComplete="current-password" maxLength={MAX_LENGTH} />
        <Input label="Mật khẩu mới" id="security-new" name="password" type="password" required autoComplete="new-password"
          minLength={MIN_LENGTH} maxLength={MAX_LENGTH} helperText={`${MIN_LENGTH}–${MAX_LENGTH} ký tự`} />
        <Input label="Nhập lại mật khẩu mới" id="security-repeat" name="repeat" type="password" required autoComplete="new-password" maxLength={MAX_LENGTH} />
        {error && <Alert type="error" message={error} />}
        <Button type="submit" isLoading={busy}>Đổi mật khẩu</Button>
      </form>
    </section>
  );
}

function ResetWithOtp({ email }: { email: string }) {
  const finish = useFinish();
  const [step, setStep] = useState<'start' | 'code'>('start');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function sendCode() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await apiClient.post('/auth/code', { email, reset: true });
      setCode('');
      setStep('code');
      setNotice('Đã gửi mã. Hãy kiểm tra hộp thư và thư rác. Mỗi lần gửi cách nhau ít nhất 60 giây.');
    } catch (cause) {
      setError(apiMessage(cause, 'Chưa gửi được mã. Vui lòng thử lại sau ít phút.'));
    } finally {
      setBusy(false);
    }
  }

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password') ?? '');
    if (code.length !== OTP_LENGTH) { setError(`Nhập đủ ${OTP_LENGTH} chữ số của mã.`); return; }
    const invalid = validateNewPassword(password, String(form.get('repeat') ?? ''));
    if (invalid) { setError(invalid); return; }
    setBusy(true);
    setError('');
    try {
      await apiClient.post('/auth/confirm', { email, reset: true, code, password });
      finish();
    } catch (cause) {
      setError(apiMessage(cause, 'Mã không đúng hoặc đã hết hạn.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.card} aria-labelledby="reset-password-title">
      <header>
        <h2 id="reset-password-title">Quên mật khẩu hiện tại?</h2>
        <p>Nhận mã OTP 8 chữ số qua email <strong>{email}</strong> rồi đặt mật khẩu mới.</p>
      </header>
      {step === 'start' ? (
        <>
          {error && <Alert type="error" message={error} />}
          <Button type="button" variant="outline" isLoading={busy} onClick={() => void sendCode()}>Gửi mã OTP</Button>
        </>
      ) : (
        <form onSubmit={confirm} noValidate>
          {notice && <p className={styles.notice} role="status">{notice}</p>}
          <OtpInput label="Mã OTP trong email" value={code} onChange={setCode} disabled={busy} autoFocus
            helperText="Mã có hiệu lực 10 phút. Sau 5 lần sai, hãy gửi lại mã mới." />
          <Input label="Mật khẩu mới" id="reset-new" name="password" type="password" required autoComplete="new-password"
            minLength={MIN_LENGTH} maxLength={MAX_LENGTH} helperText={`${MIN_LENGTH}–${MAX_LENGTH} ký tự`} />
          <Input label="Nhập lại mật khẩu mới" id="reset-repeat" name="repeat" type="password" required autoComplete="new-password" maxLength={MAX_LENGTH} />
          {error && <Alert type="error" message={error} />}
          <div className={styles.row}>
            <Button type="submit" isLoading={busy}>Đặt mật khẩu mới</Button>
            <Button type="button" variant="outline" disabled={busy} onClick={() => void sendCode()}>Gửi lại mã</Button>
          </div>
        </form>
      )}
    </section>
  );
}

export default function SecurityPage() {
  const { user } = useAuth();
  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1>Mật khẩu &amp; bảo mật</h1>
        <p>Quản lý mật khẩu đăng nhập của tài khoản {user?.email}.</p>
      </header>
      <div className={styles.grid}>
        <ChangePasswordForm />
        {user?.email && <ResetWithOtp email={user.email} />}
      </div>
    </div>
  );
}
