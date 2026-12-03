import React from 'react';
import { RouterProvider } from 'react-router-dom';
import { router } from './routes';
import { GlobalErrorBoundary } from './routes/GlobalErrorBoundary';

export const App: React.FC = () => {
  return <GlobalErrorBoundary><RouterProvider router={router} future={{ v7_startTransition: true }} /></GlobalErrorBoundary>;
};

export default App;
