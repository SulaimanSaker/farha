import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';
import type { Lang } from '../../catalog/dto/lang.query.js';
import type { StatsResponse } from './dto/responses.js';
import { getStats } from './get-stats.js';

@Injectable()
export class AdminStatsService {
  constructor(private readonly em: EntityManager) {}

  get(lang: Lang): Promise<StatsResponse> {
    return getStats(this.em.fork(), new Date(), lang);
  }
}
