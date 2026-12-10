import { type ExecutionContext, Injectable } from '@nestjs/common';
import { RateLimitGuard } from '../common/rate-limit.guard.js';
import { VISITOR_LIMITS } from './farfoor-limits.js';

/**
 * Two limits for each visitor, a minute and a day, counted across every route that asks
 * the model, so that a second route cannot give a visitor a second allowance.
 */
@Injectable()
export class FarfoorLimitGuard extends RateLimitGuard {
  override async onModuleInit(): Promise<void> {
    await super.onModuleInit();
    this.throttlers = VISITOR_LIMITS;
  }

  protected override generateKey(_context: ExecutionContext, visitor: string, name: string) {
    return `farfoor-${name}-${visitor}`;
  }
}
