import type { FeatureRoute } from '../../routes';
import type { UserRole } from '../../types/auth';
import ProfilePage from './pages/ProfilePage';
import SavedOccupationsPage from './pages/SavedOccupationsPage';
import SecurityPage from '../auth/SecurityPage';
const CANDIDATE_ROLES: UserRole[] = ['ROLE_CANDIDATE'];

/**
 * Uses a single parent route with nested children ('/profile' and '/profile/skills')
 * so React Router never unmounts ProfilePage when switching tabs on mobile/tablet,
 * preserving unsaved form state in ProfileEditForm.
 */
const profileRoutes: FeatureRoute[] = [
  {
    path: '/profile/saved',
    element: <SavedOccupationsPage />,
    handle: { layout: 'candidate' as const, roles: CANDIDATE_ROLES },
  },
  {
    path: '/profile/security',
    element: <SecurityPage />,
    handle: { layout: 'candidate' as const, roles: CANDIDATE_ROLES },
  },
  {
    path: '/profile',
    element: <ProfilePage />,
    handle: {
      layout: 'candidate' as const,
      roles: ['ROLE_CANDIDATE'],
    },
    children: [
      { index: true, element: null },
      { path: 'skills', element: null },
    ],
  },
];

export default profileRoutes;
