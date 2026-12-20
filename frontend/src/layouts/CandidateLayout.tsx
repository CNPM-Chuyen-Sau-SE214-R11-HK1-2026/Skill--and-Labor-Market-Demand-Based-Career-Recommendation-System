import React from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../context/ThemeContext';
import { SavedOccupationsProvider, useSavedOccupations } from '../features/profile/context/SavedOccupationsContext';
import { SavedJobsProvider, useSavedJobs } from '../features/jobs/context/SavedJobsContext';
import { ComparisonProvider, ComparisonTray, comparisonUrl, useComparisonSelection } from '../features/recommendations/components/ComparisonSelection';
import './candidateV3.css';
import styles from './CandidateLayout.module.css';

/**
 * Primary layout for candidates and public browsing pages.
 * Integrates standard Header, candidate quick navigation, responsive Main content area, and Footer.
 */
export const CandidateLayout: React.FC = () => {
  const { token } = useAuth();
  return (
    <SavedOccupationsProvider key={`occ-${token ?? 'guest'}`}>
      <SavedJobsProvider key={`job-${token ?? 'guest'}`}>
        <ComparisonProvider>
          <CandidateShell />
        </ComparisonProvider>
      </SavedJobsProvider>
    </SavedOccupationsProvider>
  );
};

function CandidateShell() {
  const { theme } = useTheme();
  const { user, isAuthenticated, logout } = useAuth();
  const saved = useSavedOccupations();
  const savedJobs = useSavedJobs();
  const { ids } = useComparisonSelection();
  const isCandidate = isAuthenticated && user?.role === 'ROLE_CANDIDATE';
  const location = useLocation();
  const isSkillGap = /^\/recommendations\/[^/]+\/skill-gap\/?$/.test(location.pathname);
  const showSidebar =
    isCandidate &&
    /^\/(occupations|jobs|dashboard|profile|recommendations)(\/|$)/.test(location.pathname);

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
  ];
  const navigation = <nav className={styles.tabs} aria-label="Điều hướng ứng viên">
    {tabs.map(([to,label,path]) => <NavLink key={to}
      to={to === '/recommendations/compare' ? comparisonUrl(ids) : to}
      end={to === '/profile' ? !location.pathname.startsWith('/profile/skills') : to === '/recommendations' ? !isSkillGap : to === '/jobs'}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={path}/></svg>{label}
      {to === '/profile/saved' && !saved.isLoading && !saved.error && <small>{saved.items.length}</small>}
      {to === '/profile/saved-jobs' && !savedJobs.isLoading && !savedJobs.error && <small>{savedJobs.items.length}</small>}
    </NavLink>)}
  </nav>;
  const workspace = isCandidate && <><p className={styles.label}>Không gian của bạn</p>{navigation}</>;
  const initials = user?.fullName.trim().split(/\s+/).filter((_, i, words) => i===0 || i===words.length-1).map(word=>word[0]).join('');
  return (
    <div className={styles.layoutWrapper} data-candidate-theme data-theme={theme}>
      <Header workspace={workspace} />
      <div className={showSidebar ? 'career-shell' : 'career-public'}>
        {showSidebar && <aside className={styles.sidebar}>{workspace}
          <div className={styles.identity}><span>{initials}</span><div><Link to="/profile">{user?.fullName}</Link><small>Ứng viên</small></div>
            <button onClick={logout} aria-label="Đăng xuất" title="Đăng xuất">↪</button></div>
        </aside>}
      <main className={styles.mainContent}>
        <Outlet />
      </main>
      </div>
      {isCandidate && <ComparisonTray />}
      <Footer />
    </div>
  );
};

export default CandidateLayout;
