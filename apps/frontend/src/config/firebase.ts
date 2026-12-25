import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  getAuth,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  type Auth,
  type PopupRedirectResolver,
} from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim() || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() || '',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId,
);

type ResolverConstructor = new () => {
  get _shouldInitProactively(): boolean;
};

// Pre-initialize Firebase's hidden auth iframe on page load instead of on click,
// keeping window.open() inside the click gesture for Brave/Edge/Chrome popup blockers.
function getPopupRedirectResolver(): PopupRedirectResolver | undefined {
  if (typeof browserPopupRedirectResolver !== 'function') {
    return undefined;
  }

  class ProactivePopupRedirectResolver extends (browserPopupRedirectResolver as unknown as ResolverConstructor) {
    override get _shouldInitProactively(): boolean {
      return true;
    }
  }

  return ProactivePopupRedirectResolver as unknown as PopupRedirectResolver;
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;

export function getFirebaseAuth(): Auth | null {
  if (!isFirebaseConfigured) {
    return null;
  }

  if (!cachedApp) {
    cachedApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
  }

  if (!cachedAuth) {
    try {
      cachedAuth = initializeAuth(cachedApp, {
        persistence: [
          indexedDBLocalPersistence,
          browserLocalPersistence,
          browserSessionPersistence,
        ],
        popupRedirectResolver: getPopupRedirectResolver(),
      });
    } catch {
      cachedAuth = getAuth(cachedApp);
    }
  }

  return cachedAuth;
}

if (isFirebaseConfigured && typeof window !== 'undefined') {
  getFirebaseAuth();
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
