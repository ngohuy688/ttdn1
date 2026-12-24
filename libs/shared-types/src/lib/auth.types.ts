export type UserRole = 'USER' | 'ADMIN';

export interface AuthUser {
  id: string;
  provider: string;
  providerId: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  coverUrl: string | null;
  role: UserRole;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
}

export interface OAuthExchangePayload {
  accessToken: string;
  idToken: string;
}

export interface AuthLoginResponse {
  user: AuthUser;
  isNewUser: boolean;
  tokens: AuthTokens;
}

export interface RefreshTokenPayload {
  refreshToken: string;
}

export interface RefreshTokenResponse {
  tokens: AuthTokens;
}

export interface UpdateProfilePayload {
  displayName?: string;
  avatarUrl?: string | null;
  coverUrl?: string | null;
}

export interface HealthStatus {
  status: 'ok' | 'error';
  database: 'up' | 'down';
  timestamp: string;
}

export interface ApiErrorResponse {
  statusCode: number;
  error: string;
  message: string | string[];
  path: string;
  timestamp: string;
}
