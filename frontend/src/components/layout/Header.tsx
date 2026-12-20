import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../context/ThemeContext';
import { homePathForRole, ROLE_ADMIN } from '../../routes/roleRouting';
import { shortDisplayName, userInitials } from '../../utils/userDisplay';
import styles from './Header.module.css';

export function Header({ workspace }: { workspace?: ReactNode }) {
  const { isAuthenticated, user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { pathname, key } = useLocation();
  const navigate = useNavigate();
  const [panel, setPanel] = useState<'menu' | 'search' | 'account' | null>(null);
  const [query, setQuery] = useState('');
  const header = useRef<HTMLElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  useEffect(() => setPanel(null), [key]);
  useEffect(() => {
    if (!panel) return;
    if (panel === 'search') search.current?.focus();
    function outside(event: PointerEvent) {
      if (!header.current?.contains(event.target as Node)) setPanel(null);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') { setPanel(null); trigger.current?.focus(); }
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [panel]);
  const admin = user?.role === ROLE_ADMIN;
  const isLoginPage = pathname === '/login' || pathname.startsWith('/login/');
  const isRegisterPage = pathname === '/register' || pathname.startsWith('/register/');
  const links = [
    ['/', 'Trang chủ', pathname === '/'],
    ['/occupations', 'Khám phá nghề', pathname.startsWith('/occupations')],
    ['/jobs', 'Việc làm', pathname.startsWith('/jobs')],
    [homePathForRole(user?.role), admin ? 'Quản trị' : 'Không gian ứng viên', /^\/(dashboard|profile|recommendations|admin)(\/|$)/.test(pathname)],
  ] as const;
  const globalLinks = links.map(([to,label,current]) =>
    <Link key={to} to={to} aria-current={current ? 'page' : undefined}>{label}</Link>);
  function toggle(next: 'menu' | 'search' | 'account', button: HTMLButtonElement) {
    trigger.current = button;
    setPanel(panel === next ? null : next);
  }
  function signOut() {
    logout();
    setPanel(null);
  }

  const accountLinks = (admin ? [
    ['/admin', 'Tổng quan quản trị', 'M3 12 12 3l9 9M5 10v10h14V10'],
    ['/admin/users', 'Người dùng', 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0'],
    ['/admin/settings', 'Cài đặt', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12h2M3 12h2M12 3v2M12 19v2'],
    ['/admin/security', 'Mật khẩu & bảo mật', 'M6 11V8a6 6 0 0 1 12 0v3M5 11h14v10H5z'],
  ] : [
    ['/recommendations', 'Gợi ý cho bạn', 'm12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z'],
    ['/profile/saved', 'Nghề đã lưu', 'M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z'],
    ['/profile', 'Hồ sơ của bạn', 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0'],
    ['/profile/security', 'Mật khẩu & bảo mật', 'M6 11V8a6 6 0 0 1 12 0v3M5 11h14v10H5z'],
  ]) as ReadonlyArray<readonly [string, string, string]>;
  const accountIcon = <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg>;
  return <header ref={header} className={styles.header}>
    <Link to="/" className={styles.brand} aria-label="CareerRec — Trang chủ"><img src="/careerrec-mark.png" alt=""/><b>Career<span>Rec</span></b></Link>
    <nav className={styles.nav} aria-label="Điều hướng chính">{globalLinks}</nav>
    <div className={styles.tools}>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'}
        aria-pressed={theme === 'dark'}
        title={theme === 'dark' ? 'Chế độ sáng' : 'Chế độ tối'}
      >
        {theme === 'dark' ? (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
          </svg>
        )}
      </button>
      <button aria-label="Tìm kiếm nghề nghiệp" aria-expanded={panel==='search'} aria-controls="career-search" onClick={e=>toggle('search',e.currentTarget)}>
        <svg viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/></svg>
      </button>
      {isAuthenticated ? (
        <button type="button" className={styles.userButton} aria-label={`Tài khoản: ${user?.fullName ?? ''}`}
          aria-expanded={panel === 'account'} aria-controls="career-account" aria-haspopup="menu"
          onClick={event => toggle('account', event.currentTarget)}>
          <span className={styles.avatar} aria-hidden="true">{userInitials(user?.fullName)}</span>
          <span className={styles.userName}>{shortDisplayName(user?.fullName)}</span>
          <svg className={styles.chevron} viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </button>
      ) : !isLoginPage ? (
        <Link className={styles.account} to="/login" aria-label="Đăng nhập">
          {accountIcon}<span>Đăng nhập</span>
        </Link>
      ) : null}
      <button className={styles.menuButton} aria-label="Menu" aria-expanded={panel==='menu'} aria-controls="career-menu" onClick={e=>toggle('menu',e.currentTarget)}>
        <svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
      </button>
    </div>
    {panel === 'account' && isAuthenticated && (
      <div id="career-account" className={`${styles.panel} ${styles.accountPanel}`}>
        <div className={styles.identity}>
          <span className={styles.avatar} aria-hidden="true">{userInitials(user?.fullName)}</span>
          <div><strong>{user?.fullName}</strong><small>{user?.email}</small></div>
        </div>
        <nav aria-label="Tài khoản">
          {accountLinks.map(([to, label, icon]) => (
            <Link key={to} to={to} aria-current={pathname === to ? 'page' : undefined}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg>{label}
            </Link>
          ))}
        </nav>
        <button type="button" className={styles.logout} onClick={signOut}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4H4v16h6M13 8l4 4-4 4M8 12h12" /></svg>Đăng xuất
        </button>
      </div>
    )}
    {panel==='search' && <form id="career-search" role="search" className={styles.panel} onSubmit={e=>{
      e.preventDefault(); const q=query.trim(); navigate('/occupations'+(q?'?q='+encodeURIComponent(q):'')); setPanel(null);
    }}><label htmlFor="career-global-query">Tìm kiếm nghề nghiệp</label><div className={styles.searchRow}><input ref={search} id="career-global-query" value={query} placeholder="Tên nghề bạn quan tâm…" onChange={e=>setQuery(e.target.value)}/><button>Tìm</button></div></form>}
    {panel==='menu' && <div className={styles.panel} id="career-menu"><nav aria-label="Menu thu gọn">{globalLinks}
      {!isAuthenticated && !isRegisterPage && <Link to="/register">Đăng ký</Link>}</nav>{workspace}
      {isAuthenticated && <button className={styles.logout} onClick={signOut}>Đăng xuất</button>}</div>}
  </header>;
}
