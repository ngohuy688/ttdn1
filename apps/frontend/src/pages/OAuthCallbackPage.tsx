import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  consumeStoredOAuthState,
  readAndClearOAuthCallbackFromUrl,
} from '../config/oauth';
import { useAuth } from '../contexts/AuthContext';
import { useNotification } from '../contexts/NotificationContext';
import { ApiError } from '../services/api';

/**
 * Steps 5 & 6:
 * Reads OAuth access_token + id_token from URL hash, immediately strips them
 * from browser history, validates CSRF state, and exchanges them with BE Auth API
 * for internal JWT Access & Refresh tokens.
 */
export function OAuthCallbackPage() {
  const { completeOAuthLogin } = useAuth();
  const { notifySuccess } = useNotification();
  const navigate = useNavigate();
  const handledRef = useRef(false);

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;

    const { accessToken, idToken, state, error } =
      readAndClearOAuthCallbackFromUrl();
    const { valid: stateValid, redirectPath } = consumeStoredOAuthState(state);

    if (error) {
      navigate('/login', { replace: true, state: { error } });
      return;
    }

    if (!stateValid) {
      navigate('/login', { replace: true, state: { error: 'invalid_state' } });
      return;
    }

    if (!accessToken || !idToken) {
      navigate('/login', { replace: true, state: { error: 'missing_tokens' } });
      return;
    }

    completeOAuthLogin({ accessToken, idToken })
      .then(() => {
        notifySuccess('Signed in.');
        navigate(redirectPath, { replace: true });
      })
      .catch((err: unknown) => {
        const errorCode =
          err instanceof ApiError
            ? err.status === 0
              ? 'server_unreachable'
              : err.status === 403
                ? 'account_disabled'
                : 'auth_failed'
            : 'auth_failed';
        navigate('/login', { replace: true, state: { error: errorCode } });
      });
  }, [completeOAuthLogin, navigate, notifySuccess]);

  return (
    <main className="login-layout">
      <section className="loading-screen" aria-busy="true">
        <div className="spinner" aria-label="Signing in" />
      </section>
    </main>
  );
}
