import { HttpStatus, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { apiError } from './api-error.js';

/**
 * Limits how often one visitor may call a route. The visitor is the request's address,
 * which a trusted proxy may pass on (TRUSTED_PROXIES). Counts are kept in memory.
 */
@Injectable()
export class RateLimitGuard extends ThrottlerGuard {
  protected override throwThrottlingException(): Promise<void> {
    throw apiError(HttpStatus.TOO_MANY_REQUESTS, 'TOO_MANY_REQUESTS', 'Too many requests');
  }
}
