import { BrowserRouter } from 'react-router-dom';
import { ErrorBoundary } from '@/components/common/Feedback';
import { ToastProvider } from '@/components/common/Toast';
import { PreferencesProvider } from '@/app/PreferencesContext';
import { AuthProvider } from '@/features/auth/AuthContext';
import { SyncProvider } from '@/features/offline/SyncContext';
import { AppRoutes } from '@/routes/AppRoutes';

export function App() {
  return (
    <ErrorBoundary>
      <PreferencesProvider>
        <ToastProvider>
          <AuthProvider>
            <SyncProvider>
              <BrowserRouter>
                <AppRoutes />
              </BrowserRouter>
            </SyncProvider>
          </AuthProvider>
        </ToastProvider>
      </PreferencesProvider>
    </ErrorBoundary>
  );
}

export default App;
