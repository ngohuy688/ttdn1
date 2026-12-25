import type {
  AuthLoginResponse,
  AuthUser,
  UpdateProfilePayload,
} from './auth.types';

describe('shared-types', () => {
  it('supports Firebase AuthUser, AuthLoginResponse, and UpdateProfilePayload contracts', () => {
    const user: AuthUser = {
      id: 'usr_1',
      firebaseUid: 'firebase_uid_123',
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
    };
    const patch: UpdateProfilePayload = { displayName: 'Updated' };

    expect(loginRes.user.firebaseUid).toBe('firebase_uid_123');
    expect(patch.displayName).toBe('Updated');
  });
});
