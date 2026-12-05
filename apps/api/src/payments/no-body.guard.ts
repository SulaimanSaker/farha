import { type CanActivate, type ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { apiError } from '../common/api-error.js';

/** Paying takes nothing from the browser, so any field sent, an amount too, is refused. */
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
