import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { useAuth } from '../hooks/useAuth';
import styles from './CandidateLayout.module.css';

/**
 * Primary layout for candidates and public browsing pages.
 * Integrates standard Header, candidate quick navigation, responsive Main content area, and Footer.
 */
export const CandidateLayout: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const isCandidate = isAuthenticated && user?.role === 'ROLE_CANDIDATE';

  return (
    <div className={styles.layoutWrapper}>
      <Header />
      {isCandidate && (
        <nav className={styles.candidateSubNav} aria-label="Điều hướng ứng viên">
          <div className={`container ${styles.subNavInner}`}>
            <NavLink
              to="/profile"
              className={({ isActive }) =>
                `${styles.subNavLink} ${isActive ? styles.subNavLinkActive : ''}`
              }
            >
              Hồ sơ &amp; Kỹ năng
            </NavLink>
            <NavLink
              to="/recommendations"
              className={({ isActive }) =>
                `${styles.subNavLink} ${isActive ? styles.subNavLinkActive : ''}`
              }
            >
              Gợi ý nghề nghiệp
            </NavLink>
          </div>
        </nav>
      )}
      <main className={styles.mainContent}>
        <Outlet />
      </main>
      <Footer />
    </div>
  );
};

export default CandidateLayout;
