import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { HealthService } from './health.service.js';

export interface HealthResponse {
  status: 'ok' | 'error';
  database: 'up' | 'down';
}

@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  async check(): Promise<HealthResponse> {
    if (!(await this.health.isDatabaseUp())) {
      const down: HealthResponse = { status: 'error', database: 'down' };
      throw new ServiceUnavailableException(down);
    }
    return { status: 'ok', database: 'up' };
  }
}
