import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type {
  AuthUser,
  OAuthExchangePayload,
  UpdateProfilePayload,
} from '@my-org/shared-types';
import { startOAuthRedirect } from '../config/oauth';
import { apiClient, ApiError } from '../services/api';
import { tokenStorage } from '../services/token-storage';
import { useNotification } from './NotificationContext';

export interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  loading: boolean;
  startOAuthLogin: (redirectPath?: string) => void;
  completeOAuthLogin: (payload: OAuthExchangePayload) => Promise<AuthUser>;
  updateProfile: (payload: UpdateProfilePayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { notifyError, showBanner, clearBanner } = useNotification();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const resetSession = useCallback(() => {
    tokenStorage.clear();
    setUser(null);
  }, []);

  const handleApiFailure = useCallback(
    (error: unknown) => {
      if (!(error instanceof ApiError)) return;
      if (error.status === 401) {
        resetSession();
        notifyError('Session expired. Please sign in again.');
      } else if (error.status === 403) {
        resetSession();
        notifyError('This account is disabled.');
      } else if (error.status === 0 || error.status === 503) {
        showBanner({
          variant: 'error',
          message: 'Cannot reach server. Some actions may not work.',
        });
      }
    },
    [notifyError, resetSession, showBanner],
  );

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      if (!tokenStorage.getTokens()) {
        if (active) setLoading(false);
        return;
      }

      try {
        const profile = await apiClient.getMe();
        if (active) {
          clearBanner();
          setUser(profile);
        }
      } catch (error) {
        if (active) {
          handleApiFailure(error);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void restoreSession();
    return () => {
      active = false;
    };
  }, [clearBanner, handleApiFailure]);

  const startOAuthLogin = useCallback((redirectPath = '/') => {
    startOAuthRedirect(redirectPath);
  }, []);

  const completeOAuthLogin = useCallback(
    async (payload: OAuthExchangePayload): Promise<AuthUser> => {
      const response = await apiClient.oauthLogin(payload);
      tokenStorage.setTokens(response.tokens);
      clearBanner();
      setUser(response.user);
      setLoading(false);
      return response.user;
    },
    [clearBanner],
  );

  const updateProfile = useCallback(
    async (payload: UpdateProfilePayload): Promise<AuthUser> => {
      try {
        const updated = await apiClient.updateProfile(payload);
        clearBanner();
        setUser(updated);
        return updated;
      } catch (error) {
        handleApiFailure(error);
        throw error;
      }
    },
    [clearBanner, handleApiFailure],
  );

  const logout = useCallback(async (): Promise<void> => {
    const hasTokens = Boolean(tokenStorage.getTokens());
    if (hasTokens) {
      await apiClient.logout().catch(() => undefined);
    }
    resetSession();
  }, [resetSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        loading,
        startOAuthLogin,
        completeOAuthLogin,
        updateProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
