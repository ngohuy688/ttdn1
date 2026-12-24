import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AuthModule } from '@my-org/auth';
import { DatabaseModule } from '@my-org/database';
import { AuthFeatureModule } from '../auth/auth.module';
import { HealthModule } from '../health/health.module';
import { UsersModule } from '../users/users.module';
import { HttpExceptionFilter } from './http-exception.filter';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    AuthFeatureModule,
    UsersModule,
    HealthModule,
  ],
  providers: [{ provide: APP_FILTER, useClass: HttpExceptionFilter }],
})
export class AppModule {}
