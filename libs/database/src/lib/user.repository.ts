import { Injectable } from '@nestjs/common';
import type { User } from '@prisma/client';
import type { UpdateProfilePayload } from '@my-org/shared-types';
import { PrismaService } from './prisma.service';

export interface OAuthUserSyncInput {
  provider: string;
  providerId: string;
  email: string;
  displayName?: string | null;
  avatarUrl?: string | null;
}

@Injectable()
export class UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  findByProviderAccount(
    provider: string,
    providerId: string,
  ): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { provider_providerId: { provider, providerId } },
    });
  }

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  findAll(): Promise<User[]> {
    return this.prisma.user.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async findOrCreateOAuthUser(
    input: OAuthUserSyncInput,
  ): Promise<{ user: User; isNewUser: boolean }> {
    const now = new Date();
    const normalizedEmail = input.email.trim().toLowerCase();

    return this.prisma.$transaction(async (tx) => {
      const existingByProvider = await tx.user.findUnique({
        where: {
          provider_providerId: {
            provider: input.provider,
            providerId: input.providerId,
          },
        },
      });

      const existing =
        existingByProvider ??
        (await tx.user.findUnique({ where: { email: normalizedEmail } }));

      const user = existing
        ? await tx.user.update({
            where: { id: existing.id },
            data: {
              provider: input.provider,
              providerId: input.providerId,
              email: normalizedEmail,
              displayName: existing.displayName ?? input.displayName ?? null,
              avatarUrl: existing.avatarUrl ?? input.avatarUrl ?? null,
              lastLoginAt: now,
            },
          })
        : await tx.user.create({
            data: {
              provider: input.provider,
              providerId: input.providerId,
              email: normalizedEmail,
              displayName: input.displayName ?? null,
              avatarUrl: input.avatarUrl ?? null,
              lastLoginAt: now,
            },
          });

      await tx.auditLog.create({
        data: { userId: user.id, action: 'LOGIN' },
      });

      return { user, isNewUser: !existing };
    });
  }

  async updateProfile(
    userId: string,
    payload: UpdateProfilePayload,
  ): Promise<User> {
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: userId },
        data: {
          ...(payload.displayName !== undefined
            ? { displayName: payload.displayName }
            : {}),
          ...(payload.avatarUrl !== undefined
            ? { avatarUrl: payload.avatarUrl }
            : {}),
          ...(payload.coverUrl !== undefined
            ? { coverUrl: payload.coverUrl }
            : {}),
        },
      });

      await tx.auditLog.create({
        data: { userId: user.id, action: 'PROFILE_UPDATE' },
      });

      return user;
    });
  }

  async logAction(userId: string, action: string): Promise<void> {
    await this.prisma.auditLog.create({ data: { userId, action } });
  }

  deleteById(id: string): Promise<User> {
    return this.prisma.user.delete({ where: { id } });
  }
}
