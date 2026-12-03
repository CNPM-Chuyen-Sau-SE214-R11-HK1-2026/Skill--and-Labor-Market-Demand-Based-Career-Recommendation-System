import type { FeatureRoute } from '../../routes';
import type { UserRole } from '../../types/auth';
import RecommendationsPage from './pages/RecommendationsPage';
import SkillGapPage from './pages/SkillGapPage';
import RecommendationHistoryPage from './pages/RecommendationHistoryPage';
import CompareOccupationsPage from './pages/CompareOccupationsPage';

const CANDIDATE_ROLES: UserRole[] = ['ROLE_CANDIDATE'];

const recommendationsRoutes: FeatureRoute[] = [
  {
    path: '/recommendations/history',
    element: <RecommendationHistoryPage />,
    handle: { layout: 'candidate' as const, roles: CANDIDATE_ROLES },
  },
  {
    path: '/recommendations/compare',
    element: <CompareOccupationsPage />,
    handle: { layout: 'candidate' as const, roles: CANDIDATE_ROLES },
  },
  {
    path: '/recommendations',
    element: <RecommendationsPage />,
    handle: {
      layout: 'candidate' as const,
      roles: CANDIDATE_ROLES,
    },
  },
  {
    path: '/recommendations/:occupationId/skill-gap',
    element: <SkillGapPage />,
    handle: {
      layout: 'candidate' as const,
      roles: CANDIDATE_ROLES,
    },
  },
];

export default recommendationsRoutes;
