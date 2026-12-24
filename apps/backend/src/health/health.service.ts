import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '@my-org/database';
import type { HealthStatus } from '@my-org/shared-types';

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

  async check(): Promise<HealthStatus> {
    const timestamp = new Date().toISOString();
    try {
      await this.prisma.ping();
      return { status: 'ok', database: 'up', timestamp };
    } catch {
      throw new ServiceUnavailableException({
        status: 'error',
        database: 'down',
        timestamp,
        message: 'Database connection unavailable',
      });
    }
  }
}
