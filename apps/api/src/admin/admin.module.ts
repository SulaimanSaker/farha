import { Module } from '@nestjs/common';
import { AdminOrdersController } from './orders/admin-orders.controller.js';
import { AdminOrdersService } from './orders/admin-orders.service.js';

/** The dashboard's endpoints. All of them are under /admin, which the guard covers. */
@Module({
  controllers: [AdminOrdersController],
  providers: [AdminOrdersService],
})
export class AdminModule {}
