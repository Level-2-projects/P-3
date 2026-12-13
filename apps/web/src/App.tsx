import { BrowserRouter } from 'react-router-dom';
import { AppRoutes } from './general/routes/AppRoutes';
import { AuthProvider } from './features/auth';
import { AssistantPanel } from './general/assistant/AssistantPanel';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { isApiError} from './lib/api';
import { ErrorBoundary } from './general/components/ErrorBoundary';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (count, err) => !(isApiError(err) && err.status >= 500) && count < 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
            <AssistantPanel />
          </BrowserRouter>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;