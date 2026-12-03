import React from 'react';
import { RouterProvider } from 'react-router-dom';
import { router } from './index';
import { GlobalErrorBoundary } from './GlobalErrorBoundary';

/**
 * AppRoutes wrapper component.
 * Re-exports the router provider for backward compatibility.
 */
export const AppRoutes: React.FC = () => {
  return <GlobalErrorBoundary><RouterProvider router={router} future={{ v7_startTransition: true }} /></GlobalErrorBoundary>;
};

export default AppRoutes;
