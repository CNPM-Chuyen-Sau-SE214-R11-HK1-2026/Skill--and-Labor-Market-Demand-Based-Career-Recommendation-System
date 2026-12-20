import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { AdminPreferencesProvider, useAdminPreferences } from '../features/admin/AdminPreferencesContext';
import { shortDisplayName } from '../utils/userDisplay';
import styles from './AdminLayout.module.css';

type NavigationItem = { to: string; label: string; icon: keyof typeof iconPaths; end?: boolean };
const navigation: { label: string; items: NavigationItem[] }[] = [
  { label: 'Không gian làm việc', items: [{ to: '/admin', label: 'Tổng quan', icon: 'overview', end: true }] },
  { label: 'Quản lý nghiệp vụ', items: [
    { to: '/admin/users', label: 'Người dùng', icon: 'account' },
    { to: '/admin/taxonomy', label: 'Danh mục nghề & kỹ năng', icon: 'catalog' },
    { to: '/admin/lmi', label: 'Dữ liệu thị trường', icon: 'chart' },
    { to: '/admin/data-quality', label: 'Chất lượng dữ liệu', icon: 'catalog' },
    { to: '/admin/data-sync', label: 'Nguồn & đồng bộ dữ liệu', icon: 'sync' },
  ] },
  { label: 'Vận hành hệ thống', items: [
    { to: '/admin/moderation', label: 'Kiểm duyệt DN & Tin', icon: 'shield' },
    { to: '/admin/audit', label: 'Nhật ký hệ thống', icon: 'log' },
    { to: '/admin/settings', label: 'Cài đặt', icon: 'settings' },
  ] },
];
const labels = new Map(navigation.flatMap(group => group.items.map(item => [item.to, item.label])));

const iconPaths = {
  overview: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  account: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  sync: 'M20 7v5h-5 M4 17v-5h5 M5.1 8a8 8 0 0 1 13-2L20 8 M4 16l1.9 2a8 8 0 0 0 13-2',
  catalog: 'M4 5h16v14H4z M4 10h16 M9 10v9',
  chart: 'M3 3v18h18 M6 15l5-5 4 3 5-7',
  log: 'M5 3h14v18H5z M8 8h8 M8 12h8 M8 16h5',
  shield: 'M12 3l8 4v5c0 5-3.5 8.5-8 9-4.5-.5-8-4-8-9V7l8-4z M9 12l2 2 4-4',
  menu: 'M4 6h16 M4 12h16 M4 18h16',
  collapse: 'M15 5l-7 7 7 7',
  expand: 'M9 5l7 7-7 7',
  logout: 'M10 4H4v16h6 M13 8l4 4-4 4 M8 12h12',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M15 15l6 6',
  settings: 'M4 7h16 M4 17h16 M8 4v6 M16 14v6',
};
function AdminIcon({ name }: { name: keyof typeof iconPaths }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={iconPaths[name]} /></svg>;
}

export const AdminLayout: React.FC = () => {
  const { user } = useAuth();
  if (!user) return null;
  return <AdminPreferencesProvider key={user.id} userId={user.id}><AdminWorkspace /></AdminPreferencesProvider>;
};

function AdminWorkspace() {
  const { user, logout } = useAuth();
  const accountName = user?.fullName?.trim() || user?.email || 'Tài khoản quản trị';
  const accountInitials = accountName.split(/\s+/).filter(Boolean).map(part => Array.from(part)[0]).filter(Boolean);
  const avatarLabel = (accountInitials.length > 1 ? accountInitials[0] + accountInitials[accountInitials.length - 1] : accountInitials[0] || '?').toLocaleUpperCase('vi-VN');
  const roleLabel = user?.role === 'ROLE_ADMIN' ? 'Quản trị viên' : user?.role === 'ROLE_CANDIDATE' ? 'Ứng viên' : 'Chưa rõ vai trò';
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const { preferences, setPreferences } = useAdminPreferences();
  const { collapsed, sidebarWidth } = preferences;
  const setCollapsed = (value: React.SetStateAction<boolean>) => {
    setPreferences(current => ({ ...current, collapsed: typeof value === 'function' ? value(current.collapsed) : value }));
  };
  const setSidebarWidth = (value: React.SetStateAction<number>) => {
    setPreferences(current => ({ ...current, sidebarWidth: typeof value === 'function' ? value(current.sidebarWidth) : value }));
  };
  const menuButton = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);

  const [compact, setCompact] = useState(false);
  const [panel, setPanel] = useState<'search' | 'menu' | null>(null);
  const header = useRef<HTMLElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const globalMenuButton = useRef<HTMLButtonElement>(null);
  const panelContent = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const sync = () => {
      frame = 0;
      setCompact(value => window.scrollY > (value ? 22 : 66));
    };
    const scroll = () => { if (!frame) frame = window.requestAnimationFrame(sync); };
    sync();
    window.addEventListener('scroll', scroll, { passive: true });
    return () => { window.removeEventListener('scroll', scroll); cancelAnimationFrame(frame); };
  }, []);
  useEffect(() => { setPanel(null); setMenuOpen(false); }, [location.key]);
  useEffect(() => {
    if (!panel) return;
    panelContent.current?.querySelector<HTMLElement>('input, a, button')?.focus();
    const closeOutside = (event: PointerEvent) => {
      const trigger = (panel === 'search' ? searchButton : globalMenuButton).current;
      if (event.target instanceof Node && !panelContent.current?.contains(event.target) && !trigger?.contains(event.target)) {
        setPanel(null);
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setPanel(null);
      (panel === 'search' ? searchButton : globalMenuButton).current?.focus();
    };
    const breakpoint = window.matchMedia('(max-width: 1050px)');
    const close = () => setPanel(null);
    breakpoint.addEventListener('change', close);
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', escape);
    return () => {
      breakpoint.removeEventListener('change', close);
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', escape);
    };
  }, [panel]);
  const globalLinks = [
    ['/', 'Trang chủ'], ['/occupations', 'Khám phá nghề'], ['/admin', 'Quản trị'],
  ];

  const taxonomySkills = location.pathname.startsWith('/admin/taxonomy') && new URLSearchParams(location.search).get('tab') === 'skills';
  const pageTitle = taxonomySkills ? 'Kỹ năng' : location.pathname === '/admin/taxonomy' ? 'Danh mục nghề' : labels.get(location.pathname) ?? 'Quản trị';
  useEffect(() => {
    document.title = location.pathname.startsWith('/admin') ? `CareerRec — ${pageTitle === 'Tổng quan' ? 'Tổng quan quản trị' : pageTitle}` : 'CareerRec';
    return () => { document.title = 'CareerRec'; };
  }, [location.pathname, location.search, pageTitle]);

  useEffect(() => {
    if (!menuOpen) return;
    const firstLink = sidebar.current?.querySelector<HTMLElement>('a[href]');
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    const background = [header.current, document.getElementById('admin-workspace')];
    background.forEach(element => { if (element) element.inert = true; });
    firstLink?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuButton.current?.focus();
      }
      if (event.key === 'Tab' && sidebar.current) {
        const items = [...sidebar.current.querySelectorAll<HTMLElement>('a[href], button:not(:disabled)')].filter(item => item.offsetParent !== null);
        if (!items.length) return;
        const first = items[0], last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', closeOnEscape);
    return () => { document.removeEventListener('keydown', closeOnEscape); document.body.style.overflow = previousOverflow; background.forEach(element => { if (element) element.inert = false; }); if (previousFocus?.isConnected) previousFocus.focus(); };
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const syncViewport = () => { if (!window.matchMedia('(max-width: 960px)').matches) setMenuOpen(false); };
    window.addEventListener('resize', syncViewport);
    return () => window.removeEventListener('resize', syncViewport);
  }, [menuOpen]);

  return (
    <div className={`${styles.adminWrapper} ${collapsed ? styles.collapsed : ''} ${compact ? styles.compact : ''}`}
      data-density={preferences.density} data-reduce-motion={preferences.reducedMotion}
      style={{'--admin-sidebar-width': `${collapsed ? 72 : sidebarWidth}px`} as React.CSSProperties}>
      <a className={styles.skipLink} href="#admin-main">Bỏ qua điều hướng</a>
      <header ref={header} className={styles.topbar}>
        <button ref={menuButton} type="button" className={styles.menuButton} aria-label="Mở điều hướng quản trị" aria-expanded={menuOpen} aria-controls="admin-navigation" onClick={() => { setPanel(null); setMenuOpen(true); }}>
          <AdminIcon name="menu" />
        </button>
        <Link to="/" className={styles.brand}><img src="/careerrec-brand.png" alt="" />Career<span>Rec</span></Link>
        <nav className={styles.globalNav} aria-label="Điều hướng chính">
          {globalLinks.map(([to, label]) => <Link key={to} to={to} aria-current={to === '/admin' ? 'true' : undefined}>{label}</Link>)}
        </nav>
        <div className={styles.headerTools}>
          <button ref={searchButton} type="button" aria-label="Tìm nghề trong danh mục" aria-expanded={panel === 'search'} aria-controls="admin-header-panel" onClick={() => setPanel(value => value === 'search' ? null : 'search')}><AdminIcon name="search" /></button>
          <button ref={globalMenuButton} type="button" aria-label="Tài khoản cá nhân" aria-expanded={panel === 'menu'} aria-controls="admin-header-panel" onClick={() => setPanel(value => value === 'menu' ? null : 'menu')} className={styles.headerUser}><span className={styles.headerAvatar} aria-hidden="true">{avatarLabel}</span><span className={styles.headerUserName}>{shortDisplayName(accountName)}</span></button>
        </div>
        {panel && <div id="admin-header-panel" className={styles.headerPanel} ref={panelContent}
          onBlur={event => {
            const trigger = (panel === 'search' ? searchButton : globalMenuButton).current;
            if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget) && event.relatedTarget !== trigger) setPanel(null);
          }}>
          {panel === 'search' ? <form role="search" onSubmit={event => {
            event.preventDefault();
            const query = String(new FormData(event.currentTarget).get('q') ?? '').trim();
            setPanel(null);
            searchButton.current?.focus();
            navigate({ pathname: '/admin/taxonomy', search: new URLSearchParams({ q: query }).toString() });
          }}>
            <label htmlFor="admin-global-search">Tìm nghề trong danh mục</label>
            <div><input id="admin-global-search" name="q" type="search" required /><button type="submit">Tìm kiếm</button></div>
          </form> : <>
            <div className={styles.accountPanelIdentity}>
              <span className={styles.avatar} aria-hidden="true">{avatarLabel}</span>
              <div><strong>{accountName}</strong><small>{roleLabel}</small></div>
            </div>
            <nav aria-label="Tài khoản cá nhân">
              <Link to="/admin">Tổng quan</Link>
              <Link to="/admin/users">Người dùng</Link>
              <Link to="/admin/lmi">Dữ liệu thị trường</Link>
              <Link to="/admin/settings">Cài đặt</Link>
              <Link to="/admin/security">Mật khẩu &amp; bảo mật</Link>
            </nav>
            <button type="button" onClick={logout}>Đăng xuất</button>
          </>}
        </div>}
      </header>
      <aside ref={sidebar} id="admin-navigation" className={`${styles.sidebar} ${menuOpen ? styles.sidebarOpen : ''}`} aria-label="Điều hướng quản trị" aria-modal={menuOpen || undefined} role={menuOpen ? 'dialog' : undefined}>
        {menuOpen && <button type="button" className={styles.drawerClose} onClick={() => setMenuOpen(false)}>Đóng điều hướng</button>}
        <button type="button" className={styles.collapseButton} aria-label={collapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'} title={collapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'} onClick={() => setCollapsed(value => !value)}>
          <span aria-hidden="true"><AdminIcon name={collapsed ? 'expand' : 'collapse'} /></span><span className={styles.navLinkText}>{collapsed ? 'Mở rộng' : 'Thu gọn'}</span>
        </button>
        {navigation.map(group => <nav key={group.label} className={styles.navGroup} aria-label={group.label}>
          <p className={styles.sidebarLabel}>{group.label}</p>
          {group.items.map(({ to, label, icon, end }) => (
            <NavLink key={to} end={end} to={to} aria-label={label} title={collapsed ? label : undefined} className={styles.navLink} onClick={() => setMenuOpen(false)}>
              <span className={styles.navIcon} aria-hidden="true"><AdminIcon name={icon} /></span><span className={styles.navLinkText}>{label}</span>
            </NavLink>
          ))}
        </nav>)}
        {menuOpen && <nav className={styles.navGroup} aria-label="Điều hướng chính">
          <p className={styles.sidebarLabel}>Ứng dụng</p>
          {globalLinks.slice(0, 2).map(([to, label]) => <Link key={to} to={to} className={styles.navLink}
            onClick={() => setMenuOpen(false)}>{label}</Link>)}
        </nav>}
        <div className={styles.sidebarFooter} role="group" aria-label={`Tài khoản: ${accountName}, ${roleLabel}`}>
          <span className={styles.avatar} title={accountName} aria-hidden="true">{avatarLabel}</span>
          <span className={styles.userMeta}><strong title={accountName}>{accountName}</strong><small>{roleLabel}</small></span>
          <button onClick={logout} className={styles.logoutBtn} type="button" aria-label="Đăng xuất" title="Đăng xuất"><AdminIcon name="logout" /></button>
        </div>
      </aside>
      <div className={styles.resizeHandle} role="separator" aria-orientation="vertical" aria-label="Điều chỉnh chiều rộng thanh điều hướng" aria-valuemin={72} aria-valuemax={320} aria-valuenow={collapsed ? 72 : sidebarWidth} tabIndex={0}
        onPointerDown={event => { if (event.button === 0) event.currentTarget.setPointerCapture(event.pointerId); }}
        onPointerMove={event => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
          const width = event.clientX;
          setPreferences(current => ({ ...current,
            collapsed: width < 168 ? true : width > 200 ? false : current.collapsed,
            sidebarWidth: width > 200 ? Math.max(208, Math.min(320, width)) : current.sidebarWidth,
          }));
        }}
        onDoubleClick={() => setCollapsed(value => !value)}
        onKeyDown={event => {
          if (!['Enter', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
          event.preventDefault();
          if (event.key === 'Enter') setCollapsed(value => !value);
          if (event.key === 'ArrowLeft') {
            if (sidebarWidth <= 208) setCollapsed(true);
            else if (!collapsed) setSidebarWidth(value => Math.max(208, value - 12));
          }
          if (event.key === 'ArrowRight') {
            if (collapsed) setCollapsed(false);
            else setSidebarWidth(value => Math.min(320, value + 12));
          }
        }} />

      {menuOpen && <button type="button" className={styles.mobileBackdrop} aria-label="Đóng điều hướng" onClick={() => { setMenuOpen(false); menuButton.current?.focus(); }} />}
        <div className={styles.mainColumn} id="admin-workspace">
          <nav className={styles.breadcrumb} aria-label="Đường dẫn"><Link to="/">Trang chủ</Link><span aria-hidden="true">/</span>{location.pathname === '/admin' ? <span aria-current="page">Quản trị</span> : <><Link to="/admin">Quản trị</Link><span aria-hidden="true">/</span><span aria-current="page">{pageTitle}</span></>}</nav>

        <main id="admin-main" className={styles.adminContent}>
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
