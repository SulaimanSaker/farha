import { type ArgumentsHost, Catch, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { apiError } from './api-error.js';
import { describeError } from './describe-error.js';

// The framework's own errors, such as an unknown address or a body that is too large,
// have a status but no code. Bodies of our own, such as the health check's, have no
// statusCode and are left alone.
function withCode(exception: HttpException): HttpException {
  const body = exception.getResponse();
  if (typeof body === 'object' && (!('statusCode' in body) || 'code' in body)) return exception;
  const status = exception.getStatus();
  return apiError(status, HttpStatus[status] ?? 'ERROR', exception.message);
}

/** Gives every error a stable code, and logs where unplanned ones happened. */
@Catch()
export class UnexpectedErrorFilter extends BaseExceptionFilter {
  private readonly logger = new Logger(UnexpectedErrorFilter.name);

  override catch(exception: unknown, host: ArgumentsHost): void {
    if (exception instanceof HttpException) {
      super.catch(withCode(exception), host);
      return;
    }
    // Errors from Express middleware carry their own status, which they keep.
    if (this.isHttpError(exception)) {
      super.catch(exception, host);
      return;
    }
    this.logger.error(describeError(exception));
    super.catch(
      apiError(HttpStatus.INTERNAL_SERVER_ERROR, 'INTERNAL_ERROR', 'Internal server error'),
      host,
    );
  }
}
