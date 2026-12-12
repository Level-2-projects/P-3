import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  ApiError,
  identityApi,
  isApiError,
  setUnauthorizedHandler,
  type LoginInput,
  type SessionUser,
  type UserRole,
} from '../lib/api';

export type { UserRole, SessionUser, LoginInput };

interface AuthContextValue {
  user: SessionUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (input: LoginInput, signal?: AbortSignal) => Promise<SessionUser>;
  logout: (signal?: AbortSignal) => Promise<void>;
  refreshUser: (signal?: AbortSignal) => Promise<SessionUser | null>;
}

const MOCK_STORAGE_KEY = 'bloodnet_dev_mock_user';
const USE_MOCK_AUTH =
  import.meta.env.DEV &&
  String((import.meta.env as Record<string, string | undefined>).VITE_USE_MOCK_AUTH) === 'true';

function readStoredMockUser(): SessionUser | null {
  if (!USE_MOCK_AUTH || typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(MOCK_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SessionUser) : null;
  } catch {
    return null;
  }
}


function writeStoredMockUser(mockuser: SessionUser | null): void {
  if (!USE_MOCK_AUTH || typeof window === 'undefined') return;
  try {
    if (mockuser) {
      window.sessionStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(mockuser));
    } else {
      window.sessionStorage.removeItem(MOCK_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors in dev
  }
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async (signal?: AbortSignal): Promise<SessionUser | null> => {
    if (USE_MOCK_AUTH) {
      const stored = readStoredMockUser();
      setUser(stored);
      return stored;
    }

    try {
      const currentUser = await identityApi.me(signal);
      setUser(currentUser);
      return currentUser;
    } catch (err) {
      if (isApiError(err) && err.isAborted) {
        return null;
      }
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    refreshUser(controller.signal).finally(() => {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    });
    return () => controller.abort();
  }, [refreshUser]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (USE_MOCK_AUTH) return;
      setUser(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const login = useCallback(async (input: LoginInput, signal?: AbortSignal): Promise<SessionUser> => {
    if (USE_MOCK_AUTH) {
      const { findMockuserByLogin } = await import('./mockuser');
      const mockuser = findMockuserByLogin(input);

      if (!mockuser) {
        throw new ApiError({
          message: 'Invalid mock credentials',
          status: 401,
          code: 'INVALID_CREDENTIALS',
        });
      }
      writeStoredMockUser(mockuser);
      setUser(mockuser);
      return mockuser;
    }

    const { user: loggedInUser } = await identityApi.login(input, signal);
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const logout = useCallback(async (signal?: AbortSignal): Promise<void> => {
    try {
      if (USE_MOCK_AUTH) {
        writeStoredMockUser(null);
        return;
      }
      await identityApi.logout(signal);
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      login,
      logout,
      refreshUser,
    }),
    [user, isLoading, login, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

