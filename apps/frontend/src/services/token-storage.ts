import type { AuthTokens } from '@my-org/shared-types';

const STORAGE_KEY = 'myorg.auth.tokens';

export interface StoredTokenPair {
  accessToken: string;
  refreshToken: string;
}

export class TokenStorage {
  getTokens(): StoredTokenPair | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<StoredTokenPair>;
      if (
        typeof parsed.accessToken === 'string' &&
        parsed.accessToken &&
        typeof parsed.refreshToken === 'string' &&
        parsed.refreshToken
      ) {
        return {
          accessToken: parsed.accessToken,
          refreshToken: parsed.refreshToken,
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  setTokens(tokens: Pick<AuthTokens, 'accessToken' | 'refreshToken'>): void {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      }),
    );
  }

  clear(): void {
    localStorage.removeItem(STORAGE_KEY);
  }
}

export const tokenStorage = new TokenStorage();
