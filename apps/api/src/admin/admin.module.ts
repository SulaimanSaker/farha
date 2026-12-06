import { Module } from '@nestjs/common';
import { AdminOrdersController } from './orders/admin-orders.controller.js';
import { AdminOrdersService } from './orders/admin-orders.service.js';
import { AdminProductsController } from './products/admin-products.controller.js';
import { AdminProductsService } from './products/admin-products.service.js';

/** The dashboard's endpoints. All of them are under /admin, which the guard covers. */
@Module({
  controllers: [AdminOrdersController, AdminProductsController],
  providers: [AdminOrdersService, AdminProductsService],
})
export class AdminModule {}
