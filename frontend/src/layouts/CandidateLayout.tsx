import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../context/ThemeContext';
import { SavedOccupationsProvider, useSavedOccupations } from '../features/profile/context/SavedOccupationsContext';
import { SavedJobsProvider, useSavedJobs } from '../features/jobs/context/SavedJobsContext';
import {
  ComparisonProvider,
  ComparisonTray,
  comparisonUrl,
  isComparisonTrayVisible,
  useComparisonSelection,
} from '../features/recommendations/components/ComparisonSelection';
import { readSidebarPinned, writeSidebarPinned } from './sidebarPinStorage';
import './candidateV3.css';
import styles from './CandidateLayout.module.css';

const CandidateLayoutPresenceContext = createContext(false);

export function useIsInsideCandidateLayout(): boolean {
  return useContext(CandidateLayoutPresenceContext);
}

/**
 * Primary layout for candidates and public browsing pages.
 * Integrates standard Header, candidate quick navigation, responsive Main content area, and Footer.
 */
export const CandidateLayout: React.FC = () => {
  const { token } = useAuth();
  return (
    <CandidateLayoutPresenceContext.Provider value={true}>
      <SavedOccupationsProvider key={`occ-${token ?? 'guest'}`}>
        <SavedJobsProvider key={`job-${token ?? 'guest'}`}>
          <ComparisonProvider>
            <CandidateShell />
          </ComparisonProvider>
        </SavedJobsProvider>
      </SavedOccupationsProvider>
    </CandidateLayoutPresenceContext.Provider>
  );
};

const SIDEBAR_HOVER_EXPAND_DELAY_MS = 120;

function isFocusVisibleTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  try {
    return target.matches(':focus-visible');
  } catch {
    return false;
  }
}

function CandidateShell() {
  const { theme } = useTheme();
  const { user, isAuthenticated, logout } = useAuth();
  const saved = useSavedOccupations();
  const savedJobs = useSavedJobs();
  const { ids } = useComparisonSelection();
  const [isPinned, setIsPinned] = useState<boolean>(() => readSidebarPinned());
  const [isHoverExpanded, setIsHoverExpanded] = useState(false);
  const [isKeyboardFocused, setIsKeyboardFocused] = useState(false);
  const hoverTimerRef = useRef<number | null>(null);
  const isCandidate = isAuthenticated && user?.role === 'ROLE_CANDIDATE';
  const location = useLocation();
  const isSkillGap = /^\/recommendations\/[^/]+\/skill-gap\/?$/.test(location.pathname);
  const showSidebar =
    isCandidate &&
    /^\/(occupations|jobs|dashboard|profile|recommendations)(\/|$)/.test(location.pathname);
  const showTray = isCandidate && isComparisonTrayVisible(location.pathname, ids.length);

  const clearHoverTimer = useCallback(() => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    writeSidebarPinned(isPinned);
  }, [isPinned]);

  useEffect(() => {
    if (!showSidebar) {
      clearHoverTimer();
      setIsHoverExpanded(false);
      setIsKeyboardFocused(false);
    }
    return () => clearHoverTimer();
  }, [showSidebar, clearHoverTimer]);

  const blurOnMouseClick = (event: React.MouseEvent<HTMLElement>) => {
    if (event.detail > 0) {
      event.currentTarget.blur();
    }
  };

  const handleSidebarMouseEnter = () => {
    if (isPinned) return;
    clearHoverTimer();
    hoverTimerRef.current = window.setTimeout(() => {
      hoverTimerRef.current = null;
      setIsHoverExpanded(true);
    }, SIDEBAR_HOVER_EXPAND_DELAY_MS);
  };

  const handleSidebarMouseLeave = () => {
    clearHoverTimer();
    setIsHoverExpanded(false);
  };

  const handleSidebarFocus = (event: React.FocusEvent<HTMLElement>) => {
    if (isFocusVisibleTarget(event.target)) {
      setIsKeyboardFocused(true);
    }
  };

  const handleSidebarBlur = (event: React.FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsKeyboardFocused(false);
    }
  };

  const tabs = [
    ['/dashboard', 'Tổng quan', 'M3 10l9-7 9 7v11h-6v-7H9v7H3z'],
    ['/recommendations', 'Gợi ý cho bạn', 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z'],
    ['/occupations', 'Khám phá nghề', 'M3 7h18v14H3z M8 7V4h8v3 M3 12h18'],
    ['/jobs', 'Tìm việc làm', 'M4 8h16v11H4z M9 8V5h6v3 M4 13h16'],
    ['/jobs/recommended', 'Việc làm gợi ý', 'M12 2l2.4 7.4H22l-6 4.4 2.3 7.2-6.3-4.6L5.7 21 8 13.8 2 9.4h7.6z'],
    ['/profile/saved', 'Nghề đã lưu', 'M6 3h12v18l-6-4-6 4z'],
    ['/profile/saved-jobs', 'Việc làm đã lưu', 'M5 3h14v18l-7-5-7 5z'],
    ['/recommendations/compare', 'So sánh nghề', 'M8 3v18 M16 3v18 M3 7h10 M11 17h10'],
    ['/recommendations/history', 'Lịch sử gợi ý', 'M3 11a9 9 0 1 1 2 7 M3 3v8h8 M12 7v6l4 2'],
    ['/profile', 'Hồ sơ & kỹ năng', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21a8 8 0 0 1 16 0'],
  ] as const;

  const hasSavedCount = !saved.isLoading && !saved.error;
  const hasSavedJobsCount = !savedJobs.isLoading && !savedJobs.error;

  const renderNavigation = (isSidebarNav: boolean) => (
    <nav
      className={isSidebarNav ? `${styles.tabs} ${styles.sidebarTabs}` : styles.tabs}
      aria-label="Điều hướng ứng viên"
    >
      {tabs.map(([to, label, path]) => {
        const count =
          to === '/profile/saved' && hasSavedCount
            ? saved.items.length
            : to === '/profile/saved-jobs' && hasSavedJobsCount
              ? savedJobs.items.length
              : null;
        return (
          <NavLink
            key={to}
            to={to === '/recommendations/compare' ? comparisonUrl(ids) : to}
            end={
              to === '/profile'
                ? !location.pathname.startsWith('/profile/skills')
                : to === '/recommendations'
                  ? !isSkillGap
                  : to === '/jobs'
            }
            onClick={isSidebarNav ? blurOnMouseClick : undefined}
            aria-label={label}
            title={label}
          >
            <span className={styles.tabIcon}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d={path} />
              </svg>
              {isSidebarNav && count !== null && count > 0 && (
                <span className={styles.tabDot} aria-hidden="true" />
              )}
            </span>
            <span className={styles.tabLabel}>{label}</span>
            {count !== null && <small className={styles.tabCount}>{count}</small>}
          </NavLink>
        );
      })}
    </nav>
  );

  const mobileWorkspace = isCandidate && (
    <>
      <p className={styles.label}>Không gian của bạn</p>
      {renderNavigation(false)}
    </>
  );

  const initials = user?.fullName
    .trim()
    .split(/\s+/)
    .filter((_, i, words) => i === 0 || i === words.length - 1)
    .map((word) => word[0])
    .join('');

  const pinLabel = isPinned ? 'Bỏ ghim thanh bên' : 'Ghim thanh bên';

  const handleTogglePin = (event: React.MouseEvent<HTMLButtonElement>) => {
    clearHoverTimer();
    const nextPinned = !isPinned;
    setIsPinned(nextPinned);
    if (!nextPinned) {
      setIsHoverExpanded(false);
      if (event.detail > 0) {
        setIsKeyboardFocused(false);
      }
    }
    blurOnMouseClick(event);
  };

  const isExpanded = isPinned || isHoverExpanded || isKeyboardFocused;

  const shellClass = `${
    showSidebar
      ? `career-shell${isExpanded ? '' : ' career-shell--collapsed'}`
      : 'career-public'
  }${showTray ? ' has-career-tray' : ''}`;
  return (
    <div className={styles.layoutWrapper} data-candidate-theme data-theme={theme}>
      <Header workspace={mobileWorkspace} />
      <div className={shellClass}>
        {showSidebar && (
          <div
            className={styles.sidebarRail}
            onMouseEnter={handleSidebarMouseEnter}
            onMouseLeave={handleSidebarMouseLeave}
          >
            <aside
              data-sidebar-region
              className={`${styles.sidebar}${isExpanded ? '' : ` ${styles.sidebarCollapsed}`}`}
              aria-label="Thanh điều hướng ứng viên"
              onFocus={handleSidebarFocus}
              onBlur={handleSidebarBlur}
            >
              <div className={styles.sidebarHeader}>
                <p className={styles.label}>Không gian của bạn</p>
                <button
                  type="button"
                  className={styles.pinButton}
                  onClick={handleTogglePin}
                  aria-pressed={isPinned}
                  aria-label={pinLabel}
                  title={pinLabel}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6a1 1 0 0 1 1-1h1V3H7v2h1a1 1 0 0 1 1 1z" />
                  </svg>
                </button>
              </div>
              {renderNavigation(true)}
              <div className={styles.identity}>
                <Link
                  to="/profile"
                  className={styles.identityLink}
                  onClick={blurOnMouseClick}
                  aria-label={`Hồ sơ của ${user?.fullName ?? 'ứng viên'}`}
                  title={user?.fullName ?? 'Hồ sơ ứng viên'}
                >
                  <span className={styles.avatar} aria-hidden="true">
                    {initials}
                  </span>
                  <span className={styles.identityMeta}>
                    <span className={styles.identityName}>{user?.fullName}</span>
                    <small className={styles.identityRole}>Ứng viên</small>
                  </span>
                </Link>
                <button
                  type="button"
                  className={styles.logoutButton}
                  onClick={logout}
                  aria-label="Đăng xuất"
                  title="Đăng xuất"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
                  </svg>
                </button>
              </div>
            </aside>
          </div>
        )}
        <main className={styles.mainContent}>
          <Outlet />
        </main>
      </div>
      {isCandidate && <ComparisonTray />}
      <Footer />
    </div>
  );
}

export default CandidateLayout;
