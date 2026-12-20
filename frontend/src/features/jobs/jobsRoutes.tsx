import type { FeatureRoute } from '../../routes';
import type { UserRole } from '../../types/auth';
import JobListPage from './pages/JobListPage';
import JobDetailPage from './pages/JobDetailPage';
import RecommendedJobsPage from './pages/RecommendedJobsPage';
import SavedJobsPage from './pages/SavedJobsPage';

const CANDIDATE_ROLES: UserRole[] = ['ROLE_CANDIDATE'];

const jobsRoutes: FeatureRoute[] = [
  { path: '/jobs', element: <JobListPage />, handle: { layout: 'candidate' as const, roles: [] } },
  {
    path: '/jobs/recommended',
    element: <RecommendedJobsPage />,
    handle: { layout: 'candidate' as const, roles: CANDIDATE_ROLES },
  },
  { path: '/jobs/:id', element: <JobDetailPage />, handle: { layout: 'candidate' as const, roles: [] } },
  {
    path: '/profile/saved-jobs',
    element: <SavedJobsPage />,
    handle: { layout: 'candidate' as const, roles: CANDIDATE_ROLES },
  },
];

export default jobsRoutes;
