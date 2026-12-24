import type { AuthLoginResponse, AuthUser, UpdateProfilePayload } from './auth.types';

describe('shared-types', () => {
  it('supports OAuth user, token pair, and UpdateProfilePayload contracts', () => {
    const user: AuthUser = {
      id: 'usr_1',
      provider: 'google',
      providerId: 'google_sub_123',
      email: 'demo@example.com',
      displayName: 'Demo User',
      avatarUrl: null,
      coverUrl: null,
      role: 'USER',
      isActive: true,
      lastLoginAt: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    const loginRes: AuthLoginResponse = {
      user,
      isNewUser: true,
      tokens: {
        accessToken: 'jwt.access.token',
        refreshToken: 'jwt.refresh.token',
        tokenType: 'Bearer',
        expiresIn: 900,
      },
    };
    const patch: UpdateProfilePayload = { displayName: 'Updated' };

    expect(loginRes.user.provider).toBe('google');
    expect(loginRes.tokens.tokenType).toBe('Bearer');
    expect(patch.displayName).toBe('Updated');
  });
});
