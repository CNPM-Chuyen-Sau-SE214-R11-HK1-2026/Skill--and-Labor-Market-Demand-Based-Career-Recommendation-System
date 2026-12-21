import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { apiClient } from '../../api/client';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { OtpInput } from '../../components/common/OtpInput';
import styles from './LoginPage.module.css';

export default function EmailPage({reset=false}: {reset?:boolean}) {
  const navigate = useNavigate();
  const initial = useLocation().state?.email || '';
  const [email,setEmail] = useState(initial);
  const [sent,setSent] = useState(Boolean(initial));
  const [busy,setBusy] = useState(false);
  const [done,setDone] = useState(false);
  const [notice,setNotice] = useState('');
  const [error,setError] = useState('');
  const [code,setCode] = useState('');

  async function submit(form?: FormData) {
    if (busy) return;
    setError('');
    setNotice('');
    if (form && code.length !== 8) {
      setError('Nhập đủ 8 chữ số của mã.');
      return;
    }
    if (reset && form && form.get('password') !== form.get('repeat')) {
      setError('Hai mật khẩu chưa khớp.');
      return;
    }
    setBusy(true);
    try {
      if (form) {
        await apiClient.post('/auth/confirm',{email,reset,code,
          password:reset ? form.get('password') : undefined});
        setDone(true);
      } else {
        await apiClient.post('/auth/code',{email,reset});
        setCode('');
        setSent(true);
        setNotice('Nếu email đủ điều kiện, hãy kiểm tra hộp thư và thư rác. Mỗi lần gửi cách nhau ít nhất 60 giây.');
      }
    } catch {
      setError(form ? 'Chưa xác nhận được. Kiểm tra mã hoặc yêu cầu mã mới.' : 'Chưa gửi được yêu cầu. Vui lòng thử lại.');
    } finally { setBusy(false); }
  }

  return <div className={styles.authScene} style={{gridTemplateColumns:"minmax(0,460px)",justifyContent:"center"}}><div className={styles.authCardShell}><div className={styles.authCard}>
    {done ? <div className={styles.completed}>
      <svg width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <circle cx="12" cy="12" r="10" /><path d="m7 12 3.5 3.5L17 9" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div role="status">
        <h1 className={styles.authTitle}>{reset?'Đã đổi mật khẩu':'Email đã được xác minh'}</h1>
        <p>{reset?'Hãy dùng mật khẩu mới để đăng nhập lại.':'Tài khoản đã sẵn sàng. Đăng nhập để hoàn thiện hồ sơ nghề nghiệp.'}</p>
      </div>
      <Button autoFocus className={styles.submitBtn} onClick={()=>navigate('/login',{replace:true})}>Đăng nhập ngay</Button>
    </div> : <>
      <h1 className={styles.authTitle}>{reset?'Đặt lại mật khẩu':'Xác minh email'}</h1>
      <form onSubmit={e=>{e.preventDefault(); void submit(sent ? new FormData(e.currentTarget) : undefined);}}>
        <Input label="Email đăng ký" type="email" required autoComplete="email" value={email}
          disabled={busy || sent} onChange={e=>setEmail(e.target.value)} />
        {sent && <>
          <OtpInput label="Mã trong email" value={code} onChange={setCode} disabled={busy} autoFocus
            helperText="Nhập 8 chữ số trong 10 phút. Sau 5 lần sai, hãy xin mã mới." />
          {reset && <>
            <Input label="Mật khẩu mới (8–64 ký tự)" name="password" type="password" required minLength={8} maxLength={64} autoComplete="new-password" />
            <Input label="Xác nhận mật khẩu mới" name="repeat" type="password" required autoComplete="new-password" />
          </>}
        </>}
        <p role="status">{notice}</p>
        {error && <p role="alert">{error}</p>}
        <Button type="submit" className={styles.submitBtn} isLoading={busy}>{sent ? (reset?'Đổi mật khẩu':'Xác minh'):'Gửi mã'}</Button>
        {sent && <div className={styles.authFooter}>
          <Button type="button" variant="outline" disabled={busy} onClick={()=>submit()}>Gửi lại mã</Button>
          <Button type="button" variant="outline" disabled={busy} onClick={()=>{setSent(false);setError('');setNotice('');}}>Đổi email</Button>
        </div>}
      </form>
    <p className={styles.authFooter}><Link to="/login">Về đăng nhập</Link></p>
    </>}
  </div></div></div>;
}
