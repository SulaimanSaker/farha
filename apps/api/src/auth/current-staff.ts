import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { StaffRole } from './auth-limits.js';
import { notLoggedIn } from './auth.service.js';

/** What the guard knows of a request under /admin, for the controller that follows. */
export interface StaffOnRequest {
  staff?: { role: StaffRole };
}

/**
 * The role the guard found. Without one the request is refused, rather than treated as an
 * admin's or a visitor's.
 */
export function roleOf({ staff }: StaffOnRequest): StaffRole {
  if (!staff) throw notLoggedIn();
  return staff.role;
}

/** The role of the logged-in account, so that a controller needs no second look-up. */
export const CurrentStaff = createParamDecorator((_data: unknown, context: ExecutionContext) =>
  roleOf(context.switchToHttp().getRequest<StaffOnRequest>()),
);
