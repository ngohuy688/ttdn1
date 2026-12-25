import { describe, expect, it } from 'vitest';
import { toAuthUser } from './user.mapper';

describe('toAuthUser', () => {
  it('maps Prisma User dates to ISO strings cleanly', () => {
    const mapped = toAuthUser({
      id: 'usr_1',
      firebaseUid: 'firebase_uid_1',
      email: 'demo@example.com',
      displayName: 'Demo',
      avatarUrl: null,
      coverUrl: null,
      role: 'USER',
      isActive: true,
      lastLoginAt: new Date('2026-01-01T00:00:00.000Z'),
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-02T00:00:00.000Z'),
    });

    expect(mapped.firebaseUid).toBe('firebase_uid_1');
    expect(mapped.lastLoginAt).toBe('2026-01-01T00:00:00.000Z');
    expect(mapped.createdAt).toBe('2026-01-01T00:00:00.000Z');
    expect(mapped.updatedAt).toBe('2026-01-02T00:00:00.000Z');
  });
});
