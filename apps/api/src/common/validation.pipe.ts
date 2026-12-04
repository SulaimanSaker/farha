import { type ArgumentMetadata, HttpStatus, ValidationPipe } from '@nestjs/common';
import { apiError } from './api-error.js';

// NestJS and class-transformer silently drop fields with these names before unknown
// fields are looked for, so they are checked first.
const DROPPED_NAMES = new Set([...Object.getOwnPropertyNames(Object.prototype), 'prototype']);

function invalidRequest(errors: { field: string; problems: string[] }[]) {
  return apiError(HttpStatus.BAD_REQUEST, 'VALIDATION_FAILED', 'Invalid request', { errors });
}

class StrictValidationPipe extends ValidationPipe {
  override transform(value: unknown, metadata: ArgumentMetadata) {
    const names = typeof value === 'object' && value !== null ? Object.keys(value) : [];
    const dropped = names.filter((name) => DROPPED_NAMES.has(name));
    if (dropped.length > 0) {
      throw invalidRequest(
        dropped.map((name) => ({ field: name, problems: [`property ${name} should not exist`] })),
      );
    }
    return super.transform(value, metadata);
  }
}

/** Checks every input against its DTO and rejects fields the DTO does not have. */
export const validationPipe = new StrictValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
  exceptionFactory: (errors) =>
    invalidRequest(
      errors.map((error) => ({
        field: error.property,
        problems: Object.values(error.constraints ?? {}),
      })),
    ),
});
