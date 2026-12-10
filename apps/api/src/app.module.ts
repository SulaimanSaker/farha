import { type DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AdminModule } from './admin/admin.module.js';
import { AuthModule } from './auth/auth.module.js';
import { CartModule } from './cart/cart.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { CheckoutModule } from './checkout/checkout.module.js';
import { UnexpectedErrorFilter } from './common/unexpected-error.filter.js';
import { validationPipe } from './common/validation.pipe.js';
import type { Env } from './config/env.js';
import { DatabaseModule } from './database/database.module.js';
import type { ChatModel } from './farfoor/chat-model.js';
import { ANSWER_TIMEOUT_MS } from './farfoor/farfoor-limits.js';
import { FarfoorModule } from './farfoor/farfoor.module.js';
import { OpenAiChatModel } from './farfoor/openai-chat-model.js';
import { HealthController } from './health/health.controller.js';
import { HealthService } from './health/health.service.js';
import { OrdersModule } from './orders/orders.module.js';
import type { PaymentGateway } from './payments/payment-gateway.js';
import { PaymentsModule } from './payments/payments.module.js';
import { StripeGateway } from './payments/stripe-gateway.js';
import { TasksModule } from './tasks/tasks.module.js';

// Applies only to routes guarded by RateLimitGuard: per visitor and per route.
const RATE_LIMIT = { ttl: 60_000, limit: 60 };

/** What tests put in place of outside services. */
export interface StandIns {
  gateway?: PaymentGateway;
  chatModel?: ChatModel;
  chatTimeoutMs?: number;
}

@Module({})
export class AppModule {
  static register(env: Env, standIns: StandIns = {}): DynamicModule {
    const { gateway, chatModel, chatTimeoutMs = ANSWER_TIMEOUT_MS } = standIns;
    const payments = env.stripe
      ? {
          gateway: gateway ?? new StripeGateway(env.stripe.secretKey),
          webhookSecret: env.stripe.webhookSecret,
          webUrl: env.stripe.webUrl,
        }
      : null;
    const farfoor = env.farfoor
      ? {
          model: chatModel ?? new OpenAiChatModel(env.farfoor.apiKey),
          dailyLimit: env.farfoor.dailyLimit,
          timeoutMs: chatTimeoutMs,
        }
      : null;
    return {
      module: AppModule,
      imports: [
        DatabaseModule.register(env.databaseUrl),
        ThrottlerModule.forRoot([RATE_LIMIT]),
        PaymentsModule.register(payments),
        AdminModule,
        AuthModule,
        CartModule,
        CatalogModule,
        CheckoutModule,
        FarfoorModule.register(farfoor),
        OrdersModule,
        TasksModule,
      ],
      controllers: [HealthController],
      providers: [
        HealthService,
        { provide: APP_PIPE, useValue: validationPipe },
        { provide: APP_FILTER, useClass: UnexpectedErrorFilter },
      ],
    };
  }
}
