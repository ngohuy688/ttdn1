import { createHash, randomUUID } from 'node:crypto';
import {
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  JsonWebTokenError,
  sign,
  TokenExpiredError,
  verify,
  type JwtPayload,
} from 'jsonwebtoken';
import type { AuthTokens, UserRole } from '@my-org/shared-types';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  type: 'access';
  jti: string;
}

export interface RefreshTokenPayload {
  sub: string;
  type: 'refresh';
  jti: string;
}

export interface IssuedTokenPair {
  tokens: AuthTokens;
  refreshTokenHash: string;
  refreshExpiresAt: Date;
}

function parseDurationToSeconds(raw: string, fallbackSeconds: number): number {
  const value = raw.trim();
  const match = /^(\d+)([smhd]?)$/i.exec(value);
  if (!match) return fallbackSeconds;

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  if (!Number.isFinite(amount) || amount <= 0) return fallbackSeconds;

  switch (unit) {
    case 's':
    case '':
      return amount;
    case 'm':
      return amount * 60;
    case 'h':
      return amount * 3600;
    case 'd':
      return amount * 86400;
    default:
      return fallbackSeconds;
  }
}

@Injectable()
export class JwtTokenService {
  private getAccessSecret(): string {
    const secret = (
      process.env['JWT_ACCESS_SECRET'] ||
      process.env['MANUAL_AUTH_JWT_SECRET'] ||
      ''
    ).trim();
    if (!secret) {
      throw new InternalServerErrorException('JWT_ACCESS_SECRET is not set');
    }
    return secret;
  }

  private getRefreshSecret(): string {
    const secret = (process.env['JWT_REFRESH_SECRET'] || '').trim();
    if (secret) return secret;
    return `${this.getAccessSecret()}:refresh`;
  }

  private getIssuer(): string {
    return (process.env['JWT_ISSUER'] || 'my-org-api').trim();
  }

  private getAccessTtlSeconds(): number {
    return parseDurationToSeconds(
      process.env['JWT_ACCESS_EXPIRES_IN'] || '15m',
      900,
    );
  }

  private getRefreshTtlSeconds(): number {
    return parseDurationToSeconds(
      process.env['JWT_REFRESH_EXPIRES_IN'] || '7d',
      7 * 86400,
    );
  }

  issueTokenPair(user: {
    id: string;
    email: string;
    role: UserRole;
  }): IssuedTokenPair {
    const issuer = this.getIssuer();
    const accessTtl = this.getAccessTtlSeconds();
    const refreshTtl = this.getRefreshTtlSeconds();

    const accessToken = sign(
      { email: user.email, role: user.role, type: 'access' },
      this.getAccessSecret(),
      {
        subject: user.id,
        jwtid: randomUUID(),
        issuer,
        expiresIn: accessTtl,
      },
    );

    const refreshToken = sign(
      { type: 'refresh' },
      this.getRefreshSecret(),
      {
        subject: user.id,
        jwtid: randomUUID(),
        issuer,
        expiresIn: refreshTtl,
      },
    );

    return {
      tokens: {
        accessToken,
        refreshToken,
        tokenType: 'Bearer',
        expiresIn: accessTtl,
      },
      refreshTokenHash: this.hashToken(refreshToken),
      refreshExpiresAt: new Date(Date.now() + refreshTtl * 1000),
    };
  }

  verifyAccessToken(token: string): AccessTokenPayload {
    const payload = this.verifyJwt(token, this.getAccessSecret(), 'Access');
    if (
      payload['type'] !== 'access' ||
      typeof payload.sub !== 'string' ||
      typeof payload['email'] !== 'string' ||
      (payload['role'] !== 'USER' && payload['role'] !== 'ADMIN')
    ) {
      throw new UnauthorizedException('Invalid access token');
    }

    return {
      sub: payload.sub,
      email: payload['email'],
      role: payload['role'],
      type: 'access',
      jti: typeof payload.jti === 'string' ? payload.jti : '',
    };
  }

  verifyRefreshToken(token: string): RefreshTokenPayload {
    const payload = this.verifyJwt(token, this.getRefreshSecret(), 'Refresh');
    if (payload['type'] !== 'refresh' || typeof payload.sub !== 'string') {
      throw new UnauthorizedException('Invalid refresh token');
    }

    return {
      sub: payload.sub,
      type: 'refresh',
      jti: typeof payload.jti === 'string' ? payload.jti : '',
    };
  }

  hashToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  private verifyJwt(
    token: string,
    secret: string,
    label: 'Access' | 'Refresh',
  ): JwtPayload {
    try {
      const decoded = verify(token, secret, { issuer: this.getIssuer() });
      if (!decoded || typeof decoded === 'string') {
        throw new UnauthorizedException(`Invalid ${label.toLowerCase()} token`);
      }
      return decoded;
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      if (error instanceof TokenExpiredError) {
        throw new UnauthorizedException(`${label} token expired`);
      }
      if (error instanceof JsonWebTokenError) {
        throw new UnauthorizedException(`Invalid ${label.toLowerCase()} token`);
      }
      throw new UnauthorizedException('Token verification failed');
    }
  }
}
