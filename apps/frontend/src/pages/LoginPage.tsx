import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useNotification } from '../contexts/NotificationContext';
import { ApiError } from '../services/api';

interface LocationState {
  from?: { pathname?: string };
}

function formatSignInError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 0) return 'Cannot reach backend server.';
    if (err.status === 403) return 'This account is disabled.';
    return 'Sign-in failed. Please try again.';
  }

  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/unauthorized-domain':
      return 'Please open this app at http://localhost:3000.';
    case 'auth/popup-blocked':
      return 'Popup was blocked. Allow popups and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your connection.';
    default:
      return 'Sign-in failed. Please try again.';
  }
}

export function LoginPage() {
  const { isAuthenticated, loading, signInWithGoogle } = useAuth();
  const { notifySuccess } = useNotification();
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as LocationState | null;
  const redirectPath =
    state?.from?.pathname === '/profile' ? '/profile' : '/';

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!loading && isAuthenticated) {
    return <Navigate to={redirectPath} replace />;
  }

  async function handleGoogleLogin() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const signedIn = await signInWithGoogle();
      if (signedIn) {
        notifySuccess('Signed in.');
        navigate(redirectPath, { replace: true });
      }
    } catch (err) {
      setError(formatSignInError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-layout">
      <div className="login-card">
        <Link className="back-link" to="/">
          ← Home
        </Link>
        <h1>Sign in</h1>

        {error && (
          <p className="alert alert-error" role="alert">
            {error}
          </p>
        )}

        <button
          className="google-button"
          type="button"
          onClick={handleGoogleLogin}
          disabled={busy}
          aria-busy={busy}
        >
          <svg
            className="google-svg"
            viewBox="0 0 24 24"
            width="20"
            height="20"
            aria-hidden="true"
          >
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.29v3.1A12 12 0 0 0 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.61H1.29a12 12 0 0 0 0 10.78l3.99-3.1z"
            />
            <path
              fill="#EA4335"
              d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l3.99 3.1c.95-2.84 3.6-4.95 6.72-4.95z"
            />
          </svg>
          {busy ? 'Signing in...' : 'Continue with Google'}
        </button>
      </div>
    </main>
  );
}
