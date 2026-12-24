import { BadRequestException, Injectable } from '@nestjs/common';
import { toAuthUser, UserRepository } from '@my-org/database';
import type { AuthUser } from '@my-org/shared-types';
import type { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(private readonly userRepository: UserRepository) {}

  async updateMe(userId: string, dto: UpdateUserDto): Promise<AuthUser> {
    if (
      dto.displayName === undefined &&
      dto.avatarUrl === undefined &&
      dto.coverUrl === undefined
    ) {
      throw new BadRequestException(
        'Provide at least one field to update (displayName, avatarUrl, or coverUrl)',
      );
    }

    const updated = await this.userRepository.updateProfile(userId, dto);
    return toAuthUser(updated);
  }

  async findAll(): Promise<AuthUser[]> {
    const users = await this.userRepository.findAll();
    return users.map(toAuthUser);
  }
}
