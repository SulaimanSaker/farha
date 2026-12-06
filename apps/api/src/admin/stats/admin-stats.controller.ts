import { Controller, Get, Query } from '@nestjs/common';
import { LangQuery } from '../../catalog/dto/lang.query.js';
import { AdminStatsService } from './admin-stats.service.js';
import type { StatsResponse } from './dto/responses.js';

/** Under /admin, so that the guard of ADR 0015 acts on it. It only reads, for both roles. */
@Controller('admin/stats')
export class AdminStatsController {
  constructor(private readonly stats: AdminStatsService) {}

  @Get()
  get(@Query() { lang }: LangQuery): Promise<StatsResponse> {
    return this.stats.get(lang);
  }
}
