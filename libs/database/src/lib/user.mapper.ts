import type { User } from '@prisma/client';
import type { AuthUser } from '@my-org/shared-types';

export function toAuthUser(user: User): AuthUser {
  return {
    id: user.id,
    provider: user.provider,
    providerId: user.providerId,
    email: user.email,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    coverUrl: user.coverUrl,
    role: user.role,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}
