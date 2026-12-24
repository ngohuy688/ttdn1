const API_URL =
  import.meta.env.VITE_API_URL?.trim() || 'http://localhost:3001/api';

const OAUTH_AUTH_URL =
  import.meta.env.VITE_OAUTH_AUTH_URL?.trim() ||
  'https://accounts.google.com/o/oauth2/v2/auth';
const OAUTH_CLIENT_ID = import.meta.env.VITE_OAUTH_CLIENT_ID?.trim() || '';
const OAUTH_REDIRECT_URI =
  import.meta.env.VITE_OAUTH_REDIRECT_URI?.trim() ||
  `${API_URL.replace(/\/$/, '')}/oauth/callback`;
const OAUTH_SCOPE =
  import.meta.env.VITE_OAUTH_SCOPE?.trim() || 'openid email profile';

const STATE_STORAGE_KEY = 'myorg.oauth.state';

interface StoredOAuthState {
  state: string;
  redirectPath: string;
}

export interface ParsedOAuthCallback {
  accessToken: string | null;
  idToken: string | null;
  state: string | null;
  error: string | null;
}

function generateState(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function buildOAuthAuthorizeUrl(state: string): string {
  if (!OAUTH_CLIENT_ID) {
    throw new Error('OAuth client ID is not configured.');
  }

  const params = new URLSearchParams({
    client_id: OAUTH_CLIENT_ID,
    redirect_uri: OAUTH_REDIRECT_URI,
    response_type: 'code',
    scope: OAUTH_SCOPE,
    state,
    prompt: 'select_account',
  });

  return `${OAUTH_AUTH_URL}?${params.toString()}`;
}

/**
 * Step 1: Redirect browser from FE to OAuth Server authorization page.
 */
export function startOAuthRedirect(redirectPath: string): void {
  const safePath = redirectPath === '/profile' ? '/profile' : '/';
  const state = generateState();
  const payload: StoredOAuthState = { state, redirectPath: safePath };
  sessionStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(payload));

  const authorizeUrl = buildOAuthAuthorizeUrl(state);
  window.location.assign(authorizeUrl);
}

/**
 * Step 5 -> 6 helper: Read tokens from URL hash (or query fallback) and
 * immediately strip them from the browser URL so they are not exposed in history.
 */
export function readAndClearOAuthCallbackFromUrl(): ParsedOAuthCallback {
  const hashRaw = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  const hashParams = new URLSearchParams(hashRaw);
  const queryParams = new URLSearchParams(window.location.search);

  const result: ParsedOAuthCallback = {
    accessToken:
      hashParams.get('access_token') ?? queryParams.get('access_token'),
    idToken: hashParams.get('id_token') ?? queryParams.get('id_token'),
    state: hashParams.get('state') ?? queryParams.get('state'),
    error: hashParams.get('error') ?? queryParams.get('error'),
  };

  if (window.location.hash || window.location.search) {
    window.history.replaceState(null, '', window.location.pathname);
  }

  return result;
}

export function consumeStoredOAuthState(returnedState: string | null): {
  valid: boolean;
  redirectPath: string;
} {
  const raw = sessionStorage.getItem(STATE_STORAGE_KEY);
  sessionStorage.removeItem(STATE_STORAGE_KEY);

  if (!raw || !returnedState) {
    return { valid: false, redirectPath: '/' };
  }

  try {
    const parsed = JSON.parse(raw) as Partial<StoredOAuthState>;
    const valid = typeof parsed.state === 'string' && parsed.state === returnedState;
    const redirectPath = parsed.redirectPath === '/profile' ? '/profile' : '/';
    return { valid, redirectPath };
  } catch {
    return { valid: false, redirectPath: '/' };
  }
}
