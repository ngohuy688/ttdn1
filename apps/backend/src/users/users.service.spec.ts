import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { UsersService } from './users.service';

describe('UsersService', () => {
  it('throws 400 when update payload is empty', async () => {
    const service = new UsersService({} as never);
    await expect(service.updateMe('usr_1', {})).rejects.toThrow(
      BadRequestException,
    );
  });

  it('updates displayName and returns mapped AuthUser', async () => {
    const repo = {
      updateProfile: vi.fn().mockResolvedValue({
        id: 'usr_1',
        provider: 'google',
        providerId: 'google_sub_1',
        email: 'demo@example.com',
        displayName: 'Updated Name',
        avatarUrl: null,
        coverUrl: null,
        role: 'USER',
        isActive: true,
        lastLoginAt: null,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-02T00:00:00.000Z'),
      }),
    };
    const service = new UsersService(repo as never);

    const res = await service.updateMe('usr_1', {
      displayName: 'Updated Name',
    });

    expect(repo.updateProfile).toHaveBeenCalledWith('usr_1', {
      displayName: 'Updated Name',
    });
    expect(res.displayName).toBe('Updated Name');
  });
});
