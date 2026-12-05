import { type DynamicModule, Module } from '@nestjs/common';
import { PAYMENTS, type Payments } from './payment-gateway.js';
import { PaymentsController } from './payments.controller.js';
import { PaymentsService } from './payments.service.js';

@Module({})
export class PaymentsModule {
  /** Global, because the tasks need Stripe too. */
  static register(payments: Payments | null): DynamicModule {
    return {
      module: PaymentsModule,
      global: true,
      controllers: [PaymentsController],
      providers: [PaymentsService, { provide: PAYMENTS, useValue: payments }],
      exports: [PAYMENTS],
    };
  }
}
