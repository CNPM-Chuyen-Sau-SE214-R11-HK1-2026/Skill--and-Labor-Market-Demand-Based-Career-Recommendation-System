import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Header } from '../components/layout/Header';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../context/ThemeContext';
import { AdminPreferencesProvider, useAdminPreferences } from '../features/admin/AdminPreferencesContext';
import { userInitials } from '../utils/userDisplay';
import './candidateV3.css';
import shell from './CandidateLayout.module.css';
import styles from './AdminLayout.module.css';

type NavigationItem = { to: string; label: string; icon: string; end?: boolean };
const navigation: { label: string; items: NavigationItem[] }[] = [
  { label: 'Không gian làm việc', items: [
    { to: '/admin', label: 'Tổng quan', icon: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z', end: true },
  ] },
  { label: 'Quản lý nghiệp vụ', items: [
    { to: '/admin/users', label: 'Người dùng', icon: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0' },
    { to: '/admin/taxonomy', label: 'Nghề & kỹ năng', icon: 'M4 5h16v14H4z M4 10h16 M9 10v9' },
    { to: '/admin/lmi', label: 'Dữ liệu thị trường', icon: 'M3 3v18h18 M6 15l5-5 4 3 5-7' },
    { to: '/admin/data-quality', label: 'Chất lượng dữ liệu', icon: 'M9 11l3 3 8-8 M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9' },
    { to: '/admin/data-sync', label: 'Nguồn dữ liệu', icon: 'M20 7v5h-5 M4 17v-5h5 M5.1 8a8 8 0 0 1 13-2L20 8 M4 16l1.9 2a8 8 0 0 0 13-2' },
  ] },
  { label: 'Vận hành hệ thống', items: [
    { to: '/admin/moderation', label: 'Kiểm duyệt', icon: 'M12 3l8 4v5c0 5-3.5 8.5-8 9-4.5-.5-8-4-8-9V7l8-4z M9 12l2 2 4-4' },
    { to: '/admin/audit', label: 'Nhật ký hệ thống', icon: 'M5 3h14v18H5z M8 8h8 M8 12h8 M8 16h5' },
    { to: '/admin/settings', label: 'Cài đặt', icon: 'M4 7h16 M4 17h16 M8 4v6 M16 14v6' },
  ] },
];
const labels = new Map<string, string>([
  ...navigation.flatMap(group => group.items.map(item => [item.to, item.label] as [string, string])),
  ['/admin/security', 'Mật khẩu & bảo mật'],
]);

const SIDEBAR_HOVER_EXPAND_DELAY_MS = 120;
const PIN_ICON = 'M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6a1 1 0 0 1 1-1h1V3H7v2h1a1 1 0 0 1 1 1z';

function isFocusVisibleTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  try { return target.matches(':focus-visible'); } catch { return false; }
}

export const AdminLayout: React.FC = () => {
  const { user } = useAuth();
  if (!user) return null;
  return <AdminPreferencesProvider key={user.id} userId={user.id}><AdminWorkspace /></AdminPreferencesProvider>;
};

function AdminWorkspace() {
  const { user, logout } = useAuth();
  const { theme } = useTheme();
  const location = useLocation();
  const { preferences, setPreferences } = useAdminPreferences();
  // The stored "collapsed" preference maps onto the candidate sidebar's pin: collapsed = not pinned.
  const isPinned = !preferences.collapsed;
  const [isHoverExpanded, setIsHoverExpanded] = useState(false);
  const [isKeyboardFocused, setIsKeyboardFocused] = useState(false);
  const hoverTimer = useRef<number | null>(null);
  const accountName = user?.fullName?.trim() || user?.email || 'Tài khoản quản trị';
  const roleLabel = user?.role === 'ROLE_ADMIN' ? 'Quản trị viên' : 'Chưa rõ vai trò';

  const clearHoverTimer = useCallback(() => {
    if (hoverTimer.current !== null) { window.clearTimeout(hoverTimer.current); hoverTimer.current = null; }
  }, []);
  useEffect(() => clearHoverTimer, [clearHoverTimer]);

  const taxonomySkills = location.pathname.startsWith('/admin/taxonomy') && new URLSearchParams(location.search).get('tab') === 'skills';
  const pageTitle = taxonomySkills ? 'Kỹ năng' : location.pathname === '/admin/taxonomy' ? 'Danh mục nghề' : labels.get(location.pathname) ?? 'Quản trị';
  useEffect(() => {
    document.title = `CareerRec — ${pageTitle === 'Tổng quan' ? 'Tổng quan quản trị' : pageTitle}`;
    return () => { document.title = 'CareerRec'; };
  }, [pageTitle]);

  const blurOnMouseClick = (event: React.MouseEvent<HTMLElement>) => { if (event.detail > 0) event.currentTarget.blur(); };
  const togglePin = (event: React.MouseEvent<HTMLButtonElement>) => {
    clearHoverTimer();
    const nextPinned = !isPinned;
    setPreferences(current => ({ ...current, collapsed: !nextPinned }));
    if (!nextPinned) { setIsHoverExpanded(false); if (event.detail > 0) setIsKeyboardFocused(false); }
    blurOnMouseClick(event);
  };
  const onMouseEnter = () => {
    if (isPinned) return;
    clearHoverTimer();
    hoverTimer.current = window.setTimeout(() => { hoverTimer.current = null; setIsHoverExpanded(true); }, SIDEBAR_HOVER_EXPAND_DELAY_MS);
  };
  const onMouseLeave = () => { clearHoverTimer(); setIsHoverExpanded(false); };
  const isExpanded = isPinned || isHoverExpanded || isKeyboardFocused;
  const pinLabel = isPinned ? 'Bỏ ghim thanh bên' : 'Ghim thanh bên';

  const renderNavigation = (inSidebar: boolean) => navigation.map((group, index) => (
    <div key={group.label} className={styles.navGroup} role="group" aria-label={group.label}>
      {index > 0 && <p className={styles.groupLabel}>{group.label}</p>}
      {group.items.map(({ to, label, icon, end }) => (
        <NavLink key={to} to={to} end={end} aria-label={label} title={label}
          onClick={inSidebar ? blurOnMouseClick : undefined}>
          <span className={shell.tabIcon}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg></span>
          <span className={shell.tabLabel}>{label}</span>
        </NavLink>
      ))}
    </div>
  ));

  const mobileWorkspace = <>
    <p className={shell.label}>Quản trị</p>
    <nav className={`${shell.tabs} ${styles.adminTabs}`} aria-label="Điều hướng quản trị">{renderNavigation(false)}</nav>
  </>;

  return (
    <div className={`${shell.layoutWrapper} ${styles.adminWrapper}`} data-candidate-theme data-theme={theme}
      data-density={preferences.density} data-reduce-motion={preferences.reducedMotion}>
      <a className={styles.skipLink} href="#admin-main">Bỏ qua điều hướng</a>
      <Header workspace={mobileWorkspace} />
      <div className={`career-shell${isExpanded ? '' : ' career-shell--collapsed'}`}>
        <div className={shell.sidebarRail} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave}>
          <aside data-sidebar-region className={`${shell.sidebar}${isExpanded ? '' : ` ${shell.sidebarCollapsed}`}`}
            aria-label="Điều hướng quản trị"
            onFocus={event => { if (isFocusVisibleTarget(event.target)) setIsKeyboardFocused(true); }}
            onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsKeyboardFocused(false); }}>
            <div className={shell.sidebarHeader}>
              <p className={shell.label}>Quản trị</p>
              <button type="button" className={shell.pinButton} onClick={togglePin} aria-pressed={isPinned} aria-label={pinLabel} title={pinLabel}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d={PIN_ICON} /></svg>
              </button>
            </div>
            <nav className={`${shell.tabs} ${shell.sidebarTabs} ${styles.adminTabs}`} aria-label="Điều hướng quản trị">
              {renderNavigation(true)}
            </nav>
            <div className={shell.identity}>
              <Link to="/admin/security" className={shell.identityLink} onClick={blurOnMouseClick}
                aria-label={`Tài khoản ${accountName}: mật khẩu và bảo mật`} title={accountName}>
                <span className={shell.avatar} aria-hidden="true">{userInitials(user?.fullName)}</span>
                <span className={shell.identityMeta}>
                  <span className={shell.identityName}>{accountName}</span>
                  <small className={shell.identityRole}>{roleLabel}</small>
                </span>
              </Link>
              <button type="button" className={shell.logoutButton} onClick={logout} aria-label="Đăng xuất" title="Đăng xuất">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
              </button>
            </div>
          </aside>
        </div>
        <main id="admin-main" className={`${shell.mainContent} ${styles.adminContent}`} tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;
