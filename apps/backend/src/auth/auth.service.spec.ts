import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service';

const baseDbUser = {
  id: 'usr_1',
  provider: 'google',
  providerId: 'google_sub_1',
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

const sampleIssued = {
  tokens: {
    accessToken: 'jwt.access.1',
    refreshToken: 'jwt.refresh.1',
    tokenType: 'Bearer' as const,
    expiresIn: 900,
  },
  refreshTokenHash: 'hash_1',
  refreshExpiresAt: new Date(Date.now() + 86400_000),
};

describe('AuthService (OAuth 2.0 / OIDC + Internal JWT)', () => {
  it('verifies OAuth tokens, syncs user, stores refresh hash, and returns JWT pair', async () => {
    const userRepo = {
      findByProviderAccount: vi.fn().mockResolvedValue(null),
      findByEmail: vi.fn().mockResolvedValue(null),
      findOrCreateOAuthUser: vi
        .fn()
        .mockResolvedValue({ user: baseDbUser, isNewUser: true }),
    };
    const refreshRepo = { create: vi.fn().mockResolvedValue(undefined) };
    const oauthProvider = {
      verifyTokensAndFetchUserInfo: vi.fn().mockResolvedValue({
        provider: 'google',
        providerId: 'google_sub_1',
        email: 'user@example.com',
        displayName: 'Test User',
        avatarUrl: null,
      }),
    };
    const jwtTokens = { issueTokenPair: vi.fn().mockReturnValue(sampleIssued) };

    const service = new AuthService(
      userRepo as never,
      refreshRepo as never,
      oauthProvider as never,
      jwtTokens as never,
    );

    const res = await service.loginWithOAuth({
      accessToken: 'oauth_access',
      idToken: 'oauth_id',
    });

    expect(res.isNewUser).toBe(true);
    expect(res.user.providerId).toBe('google_sub_1');
    expect(res.tokens.accessToken).toBe('jwt.access.1');
    expect(refreshRepo.create).toHaveBeenCalledWith({
      userId: 'usr_1',
      tokenHash: 'hash_1',
      expiresAt: sampleIssued.refreshExpiresAt,
    });
  });

  it('throws 403 when existing user is disabled', async () => {
    const userRepo = {
      findByProviderAccount: vi
        .fn()
        .mockResolvedValue({ ...baseDbUser, isActive: false }),
    };
    const oauthProvider = {
      verifyTokensAndFetchUserInfo: vi.fn().mockResolvedValue({
        provider: 'google',
        providerId: 'google_sub_1',
        email: 'user@example.com',
        displayName: 'Test User',
        avatarUrl: null,
      }),
    };

    const service = new AuthService(
      userRepo as never,
      {} as never,
      oauthProvider as never,
      {} as never,
    );

    await expect(
      service.loginWithOAuth({
        accessToken: 'oauth_access',
        idToken: 'oauth_id',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rotates refresh tokens on valid refresh request', async () => {
    const userRepo = { findById: vi.fn().mockResolvedValue(baseDbUser) };
    const refreshRepo = {
      findByHash: vi.fn().mockResolvedValue({
        id: 'rt_1',
        userId: 'usr_1',
        tokenHash: 'hash_old',
        expiresAt: new Date(Date.now() + 60_000),
        revokedAt: null,
      }),
      rotateToken: vi.fn().mockResolvedValue(undefined),
    };
    const jwtTokens = {
      verifyRefreshToken: vi
        .fn()
        .mockReturnValue({ sub: 'usr_1', type: 'refresh', jti: 'j1' }),
      hashToken: vi.fn().mockReturnValue('hash_old'),
      issueTokenPair: vi.fn().mockReturnValue(sampleIssued),
    };

    const service = new AuthService(
      userRepo as never,
      refreshRepo as never,
      {} as never,
      jwtTokens as never,
    );

    const res = await service.refresh('raw_refresh');
    expect(res.tokens.accessToken).toBe('jwt.access.1');
    expect(refreshRepo.rotateToken).toHaveBeenCalledTimes(1);
  });

  it('revokes all sessions if a revoked refresh token is replayed', async () => {
    const refreshRepo = {
      findByHash: vi.fn().mockResolvedValue({
        id: 'rt_1',
        userId: 'usr_1',
        tokenHash: 'hash_reused',
        expiresAt: new Date(Date.now() + 60_000),
        revokedAt: new Date(),
      }),
      revokeAllForUser: vi.fn().mockResolvedValue(undefined),
    };
    const jwtTokens = {
      verifyRefreshToken: vi
        .fn()
        .mockReturnValue({ sub: 'usr_1', type: 'refresh', jti: 'j1' }),
      hashToken: vi.fn().mockReturnValue('hash_reused'),
    };

    const service = new AuthService(
      {} as never,
      refreshRepo as never,
      {} as never,
      jwtTokens as never,
    );

    await expect(service.refresh('reused_refresh')).rejects.toThrow(
      UnauthorizedException,
    );
    expect(refreshRepo.revokeAllForUser).toHaveBeenCalledWith('usr_1');
  });

  it('revokes refresh token and logs audit on logout', async () => {
    const userRepo = { logAction: vi.fn().mockResolvedValue(undefined) };
    const refreshRepo = { revokeByHash: vi.fn().mockResolvedValue(undefined) };
    const jwtTokens = { hashToken: vi.fn().mockReturnValue('hash_1') };

    const service = new AuthService(
      userRepo as never,
      refreshRepo as never,
      {} as never,
      jwtTokens as never,
    );

    const res = await service.logout('usr_1', 'raw_refresh');
    expect(refreshRepo.revokeByHash).toHaveBeenCalledWith('hash_1');
    expect(userRepo.logAction).toHaveBeenCalledWith('usr_1', 'LOGOUT');
    expect(res.message).toBe('Logged out successfully');
  });
});
