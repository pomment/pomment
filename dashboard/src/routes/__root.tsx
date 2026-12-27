import { createRootRoute, Navigate } from '@tanstack/react-router';
import { ToastProvider } from '@tuuject/koi-react/toast';
import { AuthGate } from '../components/AuthGate';

export const Route = createRootRoute({
  component: () => (
    <ToastProvider>
      <AuthGate />
    </ToastProvider>
  ),
  notFoundComponent: () => <Navigate to="/threads" replace />,
});
