import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  ActiveUserGuard,
  CurrentUser,
  FirebaseAuthGuard,
  Roles,
  RolesGuard,
} from '@my-org/auth';
import type { DbUser } from '@my-org/database';
import type { AuthUser } from '@my-org/shared-types';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserResponseDto } from './dto/user-response.dto';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Patch('me')
  @UseGuards(FirebaseAuthGuard, ActiveUserGuard)
  @ApiOperation({ summary: 'Update current user profile' })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid input payload' })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiForbiddenResponse({ description: 'Account is disabled' })
  updateMe(
    @CurrentUser() user: DbUser,
    @Body() dto: UpdateUserDto,
  ): Promise<AuthUser> {
    return this.usersService.updateMe(user.id, dto);
  }

  @Get()
  @UseGuards(FirebaseAuthGuard, ActiveUserGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'List all users (ADMIN only)' })
  @ApiOkResponse({ type: [UserResponseDto] })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiForbiddenResponse({ description: 'Insufficient permissions' })
  findAll(): Promise<AuthUser[]> {
    return this.usersService.findAll();
  }
}
