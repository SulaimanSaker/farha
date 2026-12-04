import { type DynamicModule, Module } from '@nestjs/common';
import type { Env } from './config/env.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthController } from './health/health.controller.js';
import { HealthService } from './health/health.service.js';

@Module({})
export class AppModule {
  static register(env: Env): DynamicModule {
    return {
      module: AppModule,
      imports: [DatabaseModule.register(env.databaseUrl)],
      controllers: [HealthController],
      providers: [HealthService],
    };
  }
}
