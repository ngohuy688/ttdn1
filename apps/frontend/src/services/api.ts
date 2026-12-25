import type { User as FirebaseUser } from 'firebase/auth';
import type {
  AuthLoginResponse,
  AuthUser,
  UpdateProfilePayload,
} from '@my-org/shared-types';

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
  constructor(private readonly baseUrl: string) {}

  login(fbUser: FirebaseUser): Promise<AuthLoginResponse> {
    return this.authorizedRequest<AuthLoginResponse>(fbUser, '/auth/login', {
      method: 'POST',
    });
  }

  getMe(fbUser: FirebaseUser): Promise<AuthUser> {
    return this.authorizedRequest<AuthUser>(fbUser, '/auth/me', {
      method: 'GET',
    });
  }

  updateProfile(
    fbUser: FirebaseUser,
    payload: UpdateProfilePayload,
  ): Promise<AuthUser> {
    return this.authorizedRequest<AuthUser>(fbUser, '/users/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  logout(fbUser: FirebaseUser): Promise<{ message: string }> {
    return this.authorizedRequest<{ message: string }>(
      fbUser,
      '/auth/logout',
      {
        method: 'POST',
        keepalive: true,
      },
      false,
    );
  }

  private async authorizedRequest<T>(
    fbUser: FirebaseUser,
    path: string,
    options: RequestInit,
    retryOnUnauthorized = true,
  ): Promise<T> {
    const idToken = await fbUser.getIdToken(false);

    try {
      return await this.send<T>(path, options, idToken);
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status === 401 &&
        retryOnUnauthorized
      ) {
        const refreshedToken = await fbUser.getIdToken(true);
        return this.send<T>(path, options, refreshedToken);
      }
      throw error;
    }
  }

  private async send<T>(
    path: string,
    options: RequestInit,
    idToken?: string,
  ): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        ...options,
        headers: {
          ...(options.body ? { 'Content-Type': 'application/json' } : {}),
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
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
