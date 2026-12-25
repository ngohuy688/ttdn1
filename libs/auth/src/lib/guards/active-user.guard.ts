import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { UserRepository } from '@my-org/database';
import type { AuthenticatedRequest } from '../interfaces/authenticated-request.interface';

@Injectable()
export class ActiveUserGuard implements CanActivate {
  constructor(private readonly userRepository: UserRepository) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const uid = request.firebaseUser?.uid;

    if (!uid) {
      throw new UnauthorizedException('Missing authenticated user');
    }

    const user = await this.userRepository.findByFirebaseUid(uid);
    if (!user) {
      throw new UnauthorizedException('User profile not synchronized');
    }
    if (!user.isActive) {
      throw new ForbiddenException('Account is disabled');
    }

    request.dbUser = user;
    return true;
  }
}
