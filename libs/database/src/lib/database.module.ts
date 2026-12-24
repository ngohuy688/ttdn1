import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { RefreshTokenRepository } from './refresh-token.repository';
import { UserRepository } from './user.repository';

@Global()
@Module({
  providers: [PrismaService, UserRepository, RefreshTokenRepository],
  exports: [PrismaService, UserRepository, RefreshTokenRepository],
})
export class DatabaseModule {}
