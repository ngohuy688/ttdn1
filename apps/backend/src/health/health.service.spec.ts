import { ServiceUnavailableException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { HealthService } from './health.service';

describe('HealthService', () => {
  it('returns ok when database ping succeeds', async () => {
    const prisma = { ping: vi.fn().mockResolvedValue(undefined) };
    const service = new HealthService(prisma as never);

    const res = await service.check();
    expect(res.status).toBe('ok');
    expect(res.database).toBe('up');
  });

  it('throws 503 ServiceUnavailableException when database ping fails', async () => {
    const prisma = { ping: vi.fn().mockRejectedValue(new Error('conn refused')) };
    const service = new HealthService(prisma as never);

    await expect(service.check()).rejects.toThrow(ServiceUnavailableException);
  });
});
