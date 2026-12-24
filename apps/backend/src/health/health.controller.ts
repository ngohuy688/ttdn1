import { Controller, Get } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { HealthStatus } from '@my-org/shared-types';
import { HealthService } from './health.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({ summary: 'Check API and PostgreSQL database health' })
  @ApiOkResponse({ description: 'System healthy' })
  @ApiServiceUnavailableResponse({ description: 'Database unavailable' })
  check(): Promise<HealthStatus> {
    return this.healthService.check();
  }
}
