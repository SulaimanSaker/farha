import { type CanActivate, type ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { apiError } from './api-error.js';

/**
 * For requests that take nothing from the browser, such as paying: any field sent, an
 * amount too, is refused.
 */
@Injectable()
export class NoBodyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { body } = context.switchToHttp().getRequest<{ body?: unknown }>();
    if (body && Object.keys(body).length > 0) {
      throw apiError(HttpStatus.BAD_REQUEST, 'VALIDATION_FAILED', 'Invalid request');
    }
    return true;
  }
}
