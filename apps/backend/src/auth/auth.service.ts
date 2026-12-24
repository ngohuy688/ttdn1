import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtTokenService, OAuthProviderService } from '@my-org/auth';
import {
  RefreshTokenRepository,
  toAuthUser,
  UserRepository,
} from '@my-org/database';
import type {
  AuthLoginResponse,
  AuthUser,
  OAuthExchangePayload,
  RefreshTokenResponse,
} from '@my-org/shared-types';

@Injectable()
export class AuthService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly refreshTokenRepository: RefreshTokenRepository,
    private readonly oauthProvider: OAuthProviderService,
    private readonly jwtTokens: JwtTokenService,
  ) {}

  /**
   * Steps 7, 8, 9, 10, 11:
   * Validate OAuth tokens with provider, find/create user in DB, and issue internal JWT pair.
   */
  async loginWithOAuth(
    payload: OAuthExchangePayload,
  ): Promise<AuthLoginResponse> {
    // Steps 7 & 8: Verify access_token + id_token at OAuth Server & retrieve profile
    const profile = await this.oauthProvider.verifyTokensAndFetchUserInfo(
      payload.accessToken,
      payload.idToken,
    );

    const existing =
      (await this.userRepository.findByProviderAccount(
        profile.provider,
        profile.providerId,
      )) ?? (await this.userRepository.findByEmail(profile.email.toLowerCase()));

    if (existing && !existing.isActive) {
      throw new ForbiddenException('Account is disabled');
    }

    // Steps 9 & 10: Find or create user in PostgreSQL & get user details
    const { user, isNewUser } =
      await this.userRepository.findOrCreateOAuthUser(profile);

    // Step 11: Issue internal JWT Access Token + Refresh Token
    const issued = this.jwtTokens.issueTokenPair({
      id: user.id,
      email: user.email,
      role: user.role,
    });

    await this.refreshTokenRepository.create({
      userId: user.id,
      tokenHash: issued.refreshTokenHash,
      expiresAt: issued.refreshExpiresAt,
    });

    return {
      user: toAuthUser(user),
      isNewUser,
      tokens: issued.tokens,
    };
  }

  async refresh(refreshToken: string): Promise<RefreshTokenResponse> {
    const verified = this.jwtTokens.verifyRefreshToken(refreshToken);
    const tokenHash = this.jwtTokens.hashToken(refreshToken);
    const stored = await this.refreshTokenRepository.findByHash(tokenHash);

    if (!stored || stored.userId !== verified.sub) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Reuse detection: if a revoked token is replayed, invalidate all sessions for the user
    if (stored.revokedAt) {
      await this.refreshTokenRepository.revokeAllForUser(stored.userId);
      throw new UnauthorizedException('Refresh token has been revoked');
    }

    if (stored.expiresAt.getTime() <= Date.now()) {
      await this.refreshTokenRepository.revokeByHash(tokenHash);
      throw new UnauthorizedException('Refresh token expired');
    }

    const user = await this.userRepository.findById(stored.userId);
    if (!user) {
      throw new UnauthorizedException('User account not found');
    }
    if (!user.isActive) {
      await this.refreshTokenRepository.revokeAllForUser(user.id);
      throw new ForbiddenException('Account is disabled');
    }

    const issued = this.jwtTokens.issueTokenPair({
      id: user.id,
      email: user.email,
      role: user.role,
    });

    await this.refreshTokenRepository.rotateToken(tokenHash, {
      userId: user.id,
      tokenHash: issued.refreshTokenHash,
      expiresAt: issued.refreshExpiresAt,
    });

    return { tokens: issued.tokens };
  }

  getProfile(user: Parameters<typeof toAuthUser>[0]): AuthUser {
    return toAuthUser(user);
  }

  async logout(
    userId: string,
    refreshToken?: string,
  ): Promise<{ message: string }> {
    if (refreshToken) {
      const hash = this.jwtTokens.hashToken(refreshToken);
      await this.refreshTokenRepository.revokeByHash(hash);
    } else {
      await this.refreshTokenRepository.revokeAllForUser(userId);
    }

    await this.userRepository.logAction(userId, 'LOGOUT');
    return { message: 'Logged out successfully' };
  }
}
