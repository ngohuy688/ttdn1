import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { FirebaseAdminService } from '@my-org/auth';
import { toAuthUser, UserRepository } from '@my-org/database';
import type { AuthLoginResponse, AuthUser } from '@my-org/shared-types';

@Injectable()
export class AuthService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly firebaseAdmin: FirebaseAdminService,
  ) {}

  async login(firebaseUser: DecodedIdToken): Promise<AuthLoginResponse> {
    const email = firebaseUser.email?.trim().toLowerCase();
    if (!email) {
      throw new BadRequestException('Google account must include an email');
    }

    const existing =
      (await this.userRepository.findByFirebaseUid(firebaseUser.uid)) ??
      (await this.userRepository.findByEmail(email));

    if (existing && !existing.isActive) {
      throw new ForbiddenException('Account is disabled');
    }

    const { user, isNewUser } = await this.userRepository.syncFromFirebase({
      firebaseUid: firebaseUser.uid,
      email,
      displayName:
        typeof firebaseUser.name === 'string' ? firebaseUser.name : null,
      avatarUrl:
        typeof firebaseUser.picture === 'string' ? firebaseUser.picture : null,
    });

    return { user: toAuthUser(user), isNewUser };
  }

  getProfile(user: Parameters<typeof toAuthUser>[0]): AuthUser {
    return toAuthUser(user);
  }

  async logout(uid: string): Promise<{ message: string }> {
    await this.firebaseAdmin.revokeRefreshTokens(uid);
    const existing = await this.userRepository.findByFirebaseUid(uid);
    if (existing) {
      await this.userRepository.logAction(existing.id, 'LOGOUT');
    }
    return { message: 'Logged out successfully' };
  }
}
