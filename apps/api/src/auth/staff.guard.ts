import { type CanActivate, type ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { apiError } from '../common/api-error.js';
import { AuthService, notLoggedIn } from './auth.service.js';
import type { StaffOnRequest } from './current-staff.js';
import { STAFF_TOKEN_HEADER } from './session-token.js';

const ADMIN_ROUTE = /^\/admin(\/|$)/i;
const READING = new Set(['GET', 'HEAD']);

interface StaffRequest extends StaffOnRequest {
  method: string;
  headers: Record<string, string | string[] | undefined>;
  route?: { path?: unknown };
}

/**
 * The one check in front of every /admin address (ADR 0015). It is registered for the
 * whole application, so that a new address is covered without being listed. Without a
 * session it refuses, and only an admin may do anything but read. It leaves the role on
 * the request.
 */
@Injectable()
export class StaffGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<StaffRequest>();
    // The path the route was registered with, not the address as typed, which can be
    // written in many ways. A request without one is treated as an admin's.
    const path = request.route?.path;
    if (typeof path === 'string' && !ADMIN_ROUTE.test(path)) return true;

    const token = request.headers[STAFF_TOKEN_HEADER];
    const user = await this.auth.findUser(typeof token === 'string' ? token : undefined);
    if (!user) throw notLoggedIn();
    if (user.role !== 'ADMIN' && !READING.has(request.method)) {
      throw apiError(HttpStatus.FORBIDDEN, 'READ_ONLY', 'The demo account cannot change anything');
    }
    request.staff = { role: user.role };
    return true;
  }
}
