import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import type { AuthUser, UpdateProfilePayload } from '@my-org/shared-types';
import { getFirebaseAuth, googleProvider } from '../config/firebase';
import { apiClient, ApiError } from '../services/api';
import { useNotification } from './NotificationContext';

export interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  loading: boolean;
  signInWithGoogle: () => Promise<AuthUser | null>;
  updateProfile: (payload: UpdateProfilePayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { notifyError, showBanner, clearBanner } = useNotification();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const signingInRef = useRef(false);

  const resetSession = useCallback(async () => {
    setUser(null);
    const auth = getFirebaseAuth();
    if (auth) {
      await signOut(auth).catch(() => undefined);
    }
  }, []);

  const handleApiFailure = useCallback(
    async (error: unknown) => {
      if (!(error instanceof ApiError)) return;
      if (error.status === 401) {
        await resetSession();
        notifyError('Session expired. Please sign in again.');
      } else if (error.status === 403) {
        await resetSession();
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
    const auth = getFirebaseAuth();
    if (!auth) {
      setLoading(false);
      return;
    }

    let active = true;

    const unsubscribe = onAuthStateChanged(
      auth,
      async (fbUser: FirebaseUser | null) => {
        if (!active || signingInRef.current) {
          return;
        }
        if (!fbUser) {
          setUser(null);
          setLoading(false);
          return;
        }

        try {
          const profile = await apiClient.getMe(fbUser);
          if (active) {
            clearBanner();
            setUser(profile);
          }
        } catch (error) {
          if (active) {
            await handleApiFailure(error);
          }
        } finally {
          if (active) {
            setLoading(false);
          }
        }
      },
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [clearBanner, handleApiFailure]);

  const signInWithGoogle = useCallback(async (): Promise<AuthUser | null> => {
    const auth = getFirebaseAuth();
    if (!auth) {
      throw new Error('Firebase is not configured.');
    }

    signingInRef.current = true;
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const { user: syncedUser } = await apiClient.login(credential.user);
      clearBanner();
      setUser(syncedUser);
      setLoading(false);
      return syncedUser;
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code: unknown }).code)
          : '';

      if (code === 'auth/popup-closed-by-user') {
        if (auth.currentUser) {
          const { user: syncedUser } = await apiClient.login(auth.currentUser);
          clearBanner();
          setUser(syncedUser);
          setLoading(false);
          return syncedUser;
        }
        return null;
      }

      console.error('Google sign-in failed:', code || error);
      await resetSession();
      throw error;
    } finally {
      signingInRef.current = false;
    }
  }, [clearBanner, resetSession]);

  const updateProfile = useCallback(
    async (payload: UpdateProfilePayload): Promise<AuthUser> => {
      const fbUser = getFirebaseAuth()?.currentUser;
      if (!fbUser) {
        const err = new ApiError(401, 'Not authenticated');
        await handleApiFailure(err);
        throw err;
      }

      try {
        const updated = await apiClient.updateProfile(fbUser, payload);
        clearBanner();
        setUser(updated);
        return updated;
      } catch (error) {
        await handleApiFailure(error);
        throw error;
      }
    },
    [clearBanner, handleApiFailure],
  );

  const logout = useCallback(async (): Promise<void> => {
    const fbUser = getFirebaseAuth()?.currentUser;
    if (fbUser) {
      await apiClient.logout(fbUser).catch(() => undefined);
    }
    await resetSession();
  }, [resetSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        loading,
        signInWithGoogle,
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
