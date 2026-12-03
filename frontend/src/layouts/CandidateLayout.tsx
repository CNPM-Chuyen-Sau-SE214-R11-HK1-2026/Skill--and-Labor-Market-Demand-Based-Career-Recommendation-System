import React from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { useAuth } from '../hooks/useAuth';
import { SavedOccupationsProvider } from '../features/profile/context/SavedOccupationsContext';
import styles from './CandidateLayout.module.css';

/**
 * Primary layout for candidates and public browsing pages.
 * Integrates standard Header, candidate quick navigation, responsive Main content area, and Footer.
 */
export const CandidateLayout: React.FC = () => {
  const { user, token, isAuthenticated } = useAuth();
  const isCandidate = isAuthenticated && user?.role === 'ROLE_CANDIDATE';
  const location = useLocation();
  const isSkillGap = /^\/recommendations\/[^/]+\/skill-gap\/?$/.test(location.pathname);

  return (
    <SavedOccupationsProvider key={token ?? 'guest'}><div className={styles.layoutWrapper}>
      <Header />
      {isCandidate && (
        <nav className={styles.candidateSubNav} aria-label="Điều hướng ứng viên">
          <div className={`container ${styles.subNavInner}`}>
            {[
              ['/occupations', 'Khám phá nghề'],
              ['/profile', 'Hồ sơ'],
              ['/recommendations', 'Gợi ý'],
              ['/recommendations/history', 'Lịch sử'],
              ['/recommendations/compare', 'So sánh'],
            ].map(([to, label]) => <NavLink
              key={to}
              to={to}
              end={to === '/recommendations' && !isSkillGap}
              className={({ isActive }) =>
                `${styles.subNavLink} ${isActive ? styles.subNavLinkActive : ''}`
              }
            >
              {label}
            </NavLink>)}
          </div>
        </nav>
      )}
      <main className={styles.mainContent}>
        <Outlet />
      </main>
      <Footer />
    </div></SavedOccupationsProvider>
  );
};

export default CandidateLayout;
