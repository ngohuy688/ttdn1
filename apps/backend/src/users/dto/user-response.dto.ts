import { ApiProperty } from '@nestjs/swagger';
import type { UserRole } from '@my-org/shared-types';

export class UserResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() provider!: string;
  @ApiProperty() providerId!: string;
  @ApiProperty() email!: string;
  @ApiProperty({ nullable: true, type: String }) displayName!: string | null;
  @ApiProperty({ nullable: true, type: String }) avatarUrl!: string | null;
  @ApiProperty({ nullable: true, type: String }) coverUrl!: string | null;
  @ApiProperty({ enum: ['USER', 'ADMIN'] }) role!: UserRole;
  @ApiProperty() isActive!: boolean;
  @ApiProperty({ nullable: true, type: String }) lastLoginAt!: string | null;
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
}

export class AuthTokensDto {
  @ApiProperty() accessToken!: string;
  @ApiProperty() refreshToken!: string;
  @ApiProperty({ enum: ['Bearer'] }) tokenType!: 'Bearer';
  @ApiProperty({ description: 'Access token TTL in seconds' }) expiresIn!: number;
}

export class AuthLoginResponseDto {
  @ApiProperty({ type: UserResponseDto }) user!: UserResponseDto;
  @ApiProperty() isNewUser!: boolean;
  @ApiProperty({ type: AuthTokensDto }) tokens!: AuthTokensDto;
}

export class RefreshTokenResponseDto {
  @ApiProperty({ type: AuthTokensDto }) tokens!: AuthTokensDto;
}
