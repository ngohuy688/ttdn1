export type UserRole = 'USER' | 'ADMIN';

export interface AuthUser {
  id: string;
  firebaseUid: string;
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

export interface AuthLoginResponse {
  user: AuthUser;
  isNewUser: boolean;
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
