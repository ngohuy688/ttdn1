import type {
  AuthLoginResponse,
  AuthTokens,
  AuthUser,
  OAuthExchangePayload,
  RefreshTokenResponse,
  UpdateProfilePayload,
} from '@my-org/shared-types';
import { tokenStorage } from './token-storage';

const API_URL =
  import.meta.env.VITE_API_URL?.trim() || 'http://localhost:3001/api';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message?: string,
  ) {
    super(message || `HTTP ${status}`);
    this.name = 'ApiError';
  }
}

export class ApiClient {
  private refreshInFlight: Promise<AuthTokens> | null = null;

  constructor(private readonly baseUrl: string) {}

  /**
   * Step 6: Send OAuth access_token + id_token to BE Auth API
   * and receive user profile + internal JWT Access & Refresh tokens.
   */
  oauthLogin(payload: OAuthExchangePayload): Promise<AuthLoginResponse> {
    return this.send<AuthLoginResponse>('/auth/oauth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  getMe(): Promise<AuthUser> {
    return this.authorizedRequest<AuthUser>('/auth/me', { method: 'GET' });
  }

  updateProfile(payload: UpdateProfilePayload): Promise<AuthUser> {
    return this.authorizedRequest<AuthUser>('/users/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  logout(): Promise<{ message: string }> {
    const stored = tokenStorage.getTokens();
    return this.authorizedRequest<{ message: string }>(
      '/auth/logout',
      {
        method: 'POST',
        keepalive: true,
        body: JSON.stringify(
          stored?.refreshToken ? { refreshToken: stored.refreshToken } : {},
        ),
      },
      false,
    );
  }

  private async authorizedRequest<T>(
    path: string,
    options: RequestInit,
    retryOnUnauthorized = true,
  ): Promise<T> {
    const tokens = tokenStorage.getTokens();
    if (!tokens) {
      throw new ApiError(401, 'Not authenticated');
    }

    try {
      return await this.send<T>(path, options, tokens.accessToken);
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status === 401 &&
        retryOnUnauthorized &&
        tokens.refreshToken
      ) {
        const refreshed = await this.refreshAccessToken(tokens.refreshToken);
        return this.send<T>(path, options, refreshed.accessToken);
      }
      throw error;
    }
  }

  private refreshAccessToken(refreshToken: string): Promise<AuthTokens> {
    if (!this.refreshInFlight) {
      this.refreshInFlight = this.send<RefreshTokenResponse>('/auth/refresh', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      })
        .then((res) => {
          tokenStorage.setTokens(res.tokens);
          return res.tokens;
        })
        .catch((err) => {
          tokenStorage.clear();
          throw err;
        })
        .finally(() => {
          this.refreshInFlight = null;
        });
    }

    return this.refreshInFlight;
  }

  private async send<T>(
    path: string,
    options: RequestInit,
    accessToken?: string,
  ): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        ...options,
        headers: {
          ...(options.body ? { 'Content-Type': 'application/json' } : {}),
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
      });
    } catch {
      throw new ApiError(0, 'Unable to reach server');
    }

    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as {
        message?: string | string[];
      } | null;
      const msg = Array.isArray(body?.message)
        ? body.message[0]
        : body?.message;
      throw new ApiError(response.status, msg);
    }

    return (await response.json()) as T;
  }
}

export const apiClient = new ApiClient(API_URL);
