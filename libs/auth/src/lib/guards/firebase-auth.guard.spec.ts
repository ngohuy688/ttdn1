import {
  ForbiddenException,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { FirebaseAdminService } from '../firebase-admin.service';
import type { AuthenticatedRequest } from '../interfaces/authenticated-request.interface';
import { FirebaseAuthGuard } from './firebase-auth.guard';

function createContext(authorization?: string): {
  ctx: ExecutionContext;
  req: Partial<AuthenticatedRequest>;
} {
  const req: Partial<AuthenticatedRequest> = {
    headers: authorization ? { authorization } : {},
  };
  const ctx = {
    switchToHttp: () => ({
      getRequest: () => req,
    }),
  } as unknown as ExecutionContext;
  return { ctx, req };
}

describe('FirebaseAuthGuard', () => {
  it('rejects requests without Bearer header', async () => {
    const mockFirebase = {
      verifyIdToken: vi.fn(),
    } as unknown as FirebaseAdminService;
    const guard = new FirebaseAuthGuard(mockFirebase);

    await expect(guard.canActivate(createContext().ctx)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('verifies token with checkRevoked=true and attaches firebaseUser', async () => {
    const decoded = { uid: 'fb_uid_1', email: 'demo@example.com' };
    const mockFirebase = {
      verifyIdToken: vi.fn().mockResolvedValue(decoded),
    } as unknown as FirebaseAdminService;
    const guard = new FirebaseAuthGuard(mockFirebase);
    const { ctx, req } = createContext('Bearer valid.firebase.token');

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(mockFirebase.verifyIdToken).toHaveBeenCalledWith(
      'valid.firebase.token',
      true,
    );
    expect(req.firebaseUser).toEqual(decoded);
  });

  it('throws 401 when ID token is expired or revoked', async () => {
    const mockFirebase = {
      verifyIdToken: vi
        .fn()
        .mockRejectedValue({ code: 'auth/id-token-expired' }),
    } as unknown as FirebaseAdminService;
    const guard = new FirebaseAuthGuard(mockFirebase);

    await expect(
      guard.canActivate(createContext('Bearer expired.token').ctx),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('throws 403 when Firebase user account is disabled', async () => {
    const mockFirebase = {
      verifyIdToken: vi
        .fn()
        .mockRejectedValue({ code: 'auth/user-disabled' }),
    } as unknown as FirebaseAdminService;
    const guard = new FirebaseAuthGuard(mockFirebase);

    await expect(
      guard.canActivate(createContext('Bearer disabled.token').ctx),
    ).rejects.toThrow(ForbiddenException);
  });
});
