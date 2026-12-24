import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  Validate,
  ValidateIf,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator';
import {
  DISPLAY_NAME_MAX_LENGTH,
  DISPLAY_NAME_MIN_LENGTH,
  isValidImageSource,
  MAX_IMAGE_DATA_URL_LENGTH,
} from '@my-org/shared-utils';

@ValidatorConstraint({ name: 'isImageSource', async: false })
class IsImageSourceConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return typeof value === 'string' && isValidImageSource(value);
  }

  defaultMessage(): string {
    return 'Must be a valid http(s) URL or raster image data URL';
  }
}

const normalizeNullableImage = ({ value }: { value: unknown }) => {
  if (value === null) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return value;
};

export class UpdateUserDto {
  @ApiPropertyOptional({
    example: 'Nguyen Van A',
    minLength: DISPLAY_NAME_MIN_LENGTH,
    maxLength: DISPLAY_NAME_MAX_LENGTH,
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(DISPLAY_NAME_MIN_LENGTH)
  @MaxLength(DISPLAY_NAME_MAX_LENGTH)
  displayName?: string;

  @ApiPropertyOptional({
    example: 'https://example.com/avatar.png',
    nullable: true,
  })
  @IsOptional()
  @Transform(normalizeNullableImage)
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(MAX_IMAGE_DATA_URL_LENGTH)
  @Validate(IsImageSourceConstraint)
  avatarUrl?: string | null;

  @ApiPropertyOptional({
    description: 'Profile background image URL or base64 data URL',
    nullable: true,
  })
  @IsOptional()
  @Transform(normalizeNullableImage)
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(MAX_IMAGE_DATA_URL_LENGTH)
  @Validate(IsImageSourceConstraint)
  coverUrl?: string | null;
}
