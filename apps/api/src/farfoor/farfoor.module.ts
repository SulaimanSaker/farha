import { type DynamicModule, Module } from '@nestjs/common';
import { FarfoorController } from './farfoor.controller.js';
import { FARFOOR, type Farfoor, FarfoorService } from './farfoor.service.js';

@Module({})
export class FarfoorModule {
  static register(farfoor: Farfoor | null): DynamicModule {
    return {
      module: FarfoorModule,
      controllers: [FarfoorController],
      providers: [FarfoorService, { provide: FARFOOR, useValue: farfoor }],
    };
  }
}
