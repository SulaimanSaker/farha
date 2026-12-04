import { HttpException, type HttpStatus } from '@nestjs/common';

/** An error whose code clients can rely on, whatever the wording of the message. */
export function apiError(
  status: HttpStatus,
  code: string,
  message: string,
  details: object = {},
): HttpException {
  return new HttpException({ statusCode: status, code, message, ...details }, status);
}
