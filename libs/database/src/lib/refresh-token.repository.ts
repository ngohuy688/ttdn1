import { Injectable } from '@nestjs/common';
import type { RefreshToken } from '@prisma/client';
import { PrismaService } from './prisma.service';

export interface CreateRefreshTokenInput {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
}

@Injectable()
export class RefreshTokenRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(input: CreateRefreshTokenInput): Promise<RefreshToken> {
    return this.prisma.refreshToken.create({ data: input });
  }

  findByHash(tokenHash: string): Promise<RefreshToken | null> {
    return this.prisma.refreshToken.findUnique({ where: { tokenHash } });
  }

  async revokeByHash(tokenHash: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async rotateToken(
    oldTokenHash: string,
    nextToken: CreateRefreshTokenInput,
  ): Promise<RefreshToken> {
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      await tx.refreshToken.updateMany({
        where: { tokenHash: oldTokenHash, revokedAt: null },
        data: { revokedAt: now },
      });

      const created = await tx.refreshToken.create({ data: nextToken });

      await tx.auditLog.create({
        data: { userId: nextToken.userId, action: 'REFRESH' },
      });

      return created;
    });
  }
}
