import type { FeatureRoute } from '../../routes';
import type { UserRole } from '../../types/auth';
import RecommendationsPage from './pages/RecommendationsPage';
import SkillGapPage from './pages/SkillGapPage';

const CANDIDATE_ROLES: UserRole[] = ['ROLE_CANDIDATE'];

const recommendationsRoutes: FeatureRoute[] = [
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
