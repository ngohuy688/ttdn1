import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { FirebaseAdminService } from '../firebase-admin.service';
import type { AuthenticatedRequest } from '../interfaces/authenticated-request.interface';

@Injectable()
export class FirebaseAuthGuard implements CanActivate {
  private readonly logger = new Logger(FirebaseAuthGuard.name);

  constructor(private readonly firebaseAdmin: FirebaseAdminService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractBearerToken(request.headers?.authorization);

    if (!token) {
      throw new UnauthorizedException('Missing or invalid Bearer token');
    }

    try {
      request.firebaseUser = await this.firebaseAdmin.verifyIdToken(
        token,
        true,
      );
      return true;
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code: unknown }).code)
          : '';

      this.logger.warn(
        `Firebase token verification failed (${code || 'unknown'}): ${
          error instanceof Error ? error.message : 'invalid token'
        }`,
      );

      if (code === 'auth/user-disabled') {
        throw new ForbiddenException('Account is disabled');
      }
      if (code === 'auth/id-token-expired') {
        throw new UnauthorizedException('ID token has expired');
      }
      if (code === 'auth/id-token-revoked') {
        throw new UnauthorizedException('ID token has been revoked');
      }
      throw new UnauthorizedException('Invalid ID token');
    }
  }

  private extractBearerToken(header?: string): string | null {
    if (!header) {
      return null;
    }
    const [scheme, token] = header.trim().split(/\s+/);
    return scheme === 'Bearer' && token ? token : null;
  }
}
