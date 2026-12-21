import type { ReactElement } from 'react';
import { NotFoundPage } from '../../pages/NotFoundPage';
import AdminHome from './AdminHome';
import LmiPage from './LmiPage';
import TaxonomyPage from './TaxonomyPage';
import UsersPage from './UsersPage';
import AuditPage from './AuditPage';
import ModerationPage from './ModerationPage';
import AdminSettingsPage from './AdminSettingsPage';
import SecurityPage from '../auth/SecurityPage';
import DataQualityPage from './DataQualityPage';
import DataSyncPage from './DataSyncPage';
type FeatureRoute = {
    path: string;
    element: ReactElement;
    handle: {
        layout: 'admin';
        roles: [
            'ROLE_ADMIN'
        ];
    };
};
const adminRoutes: FeatureRoute[] = [
    { path: '/admin', element: <AdminHome />, handle: { layout: 'admin', roles: ['ROLE_ADMIN'] } },
    { path: '/admin/lmi', element: <LmiPage />, handle: { layout: 'admin', roles: ['ROLE_ADMIN'] } },
    { path: '/admin/taxonomy', element: <TaxonomyPage />, handle: { layout: 'admin', roles: ['ROLE_ADMIN'] } },
    { path: '/admin/users', element: <UsersPage />, handle: { layout: 'admin', roles: ['ROLE_ADMIN'] } },
    { path: '/admin/audit', element: <AuditPage />, handle: { layout: 'admin', roles: ['ROLE_ADMIN'] } },
    { path: '/admin/moderation', element: <ModerationPage />, handle: { layout: 'admin', roles: ['ROLE_ADMIN'] } },
    { path: '/admin/settings', element: <AdminSettingsPage />, handle: { layout: 'admin', roles: ['ROLE_ADMIN'] } },
    { path: '/admin/security', element: <SecurityPage />, handle: { layout: 'admin', roles: ['ROLE_ADMIN'] } },
    { path: '/admin/data-quality', element: <DataQualityPage />, handle: { layout: 'admin', roles: ['ROLE_ADMIN'] } },
    { path: '/admin/data-sync', element: <DataSyncPage />, handle: { layout: 'admin', roles: ['ROLE_ADMIN'] } },
    { path: '/admin/*', element: <NotFoundPage />, handle: { layout: 'admin', roles: ['ROLE_ADMIN'] } },
];
export default adminRoutes;
