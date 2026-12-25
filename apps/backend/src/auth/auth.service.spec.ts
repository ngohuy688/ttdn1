import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service';

const baseDbUser = {
  id: 'usr_1',
  firebaseUid: 'fb_uid_1',
  email: 'user@example.com',
  displayName: 'Test User',
  avatarUrl: null,
  coverUrl: null,
  role: 'USER' as const,
  isActive: true,
  lastLoginAt: new Date('2026-01-01T00:00:00.000Z'),
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};

describe('AuthService', () => {
  it('syncs a new Firebase user on first login', async () => {
    const userRepo = {
      findByFirebaseUid: vi.fn().mockResolvedValue(null),
      findByEmail: vi.fn().mockResolvedValue(null),
      syncFromFirebase: vi
        .fn()
        .mockResolvedValue({ user: baseDbUser, isNewUser: true }),
    };
    const firebaseAdmin = { revokeRefreshTokens: vi.fn() };
    const service = new AuthService(userRepo as never, firebaseAdmin as never);

    const res = await service.login({
      uid: 'fb_uid_1',
      email: 'user@example.com',
      name: 'Test User',
    } as never);

    expect(res.isNewUser).toBe(true);
    expect(res.user.firebaseUid).toBe('fb_uid_1');
  });

  it('rejects login when email is missing', async () => {
    const service = new AuthService({} as never, {} as never);
    await expect(service.login({ uid: 'fb_1' } as never)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('throws 403 when existing user is inactive', async () => {
    const userRepo = {
      findByFirebaseUid: vi
        .fn()
        .mockResolvedValue({ ...baseDbUser, isActive: false }),
      findByEmail: vi.fn(),
    };
    const service = new AuthService(userRepo as never, {} as never);

    await expect(
      service.login({ uid: 'fb_uid_1', email: 'user@example.com' } as never),
    ).rejects.toThrow(ForbiddenException);
  });

  it('revokes refresh tokens and logs audit on logout', async () => {
    const userRepo = {
      findByFirebaseUid: vi.fn().mockResolvedValue(baseDbUser),
      logAction: vi.fn().mockResolvedValue(undefined),
    };
    const firebaseAdmin = {
      revokeRefreshTokens: vi.fn().mockResolvedValue(undefined),
    };
    const service = new AuthService(userRepo as never, firebaseAdmin as never);

    const res = await service.logout('fb_uid_1');

    expect(firebaseAdmin.revokeRefreshTokens).toHaveBeenCalledWith('fb_uid_1');
    expect(userRepo.logAction).toHaveBeenCalledWith('usr_1', 'LOGOUT');
    expect(res.message).toBe('Logged out successfully');
  });
});
