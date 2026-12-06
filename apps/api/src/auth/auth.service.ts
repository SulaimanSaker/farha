import { UniqueConstraintViolationException } from '@mikro-orm/core';
import { EntityManager } from '@mikro-orm/postgresql';
import { HttpStatus, Injectable } from '@nestjs/common';
import { apiError } from '../common/api-error.js';
import { DEMO_EMAIL, normalizeEmail, SESSION_MS } from './auth-limits.js';
import type { StaffResponse } from './dto/responses.js';
import { StaffSession, StaffUser } from './entities/index.js';
import { verifyPassword } from './password.js';
import { hashSessionToken, isSessionToken, newSessionToken } from './session-token.js';

export interface StartedSession {
  token: string;
  staff: StaffResponse;
}

export const notLoggedIn = () =>
  apiError(HttpStatus.UNAUTHORIZED, 'NOT_LOGGED_IN', 'Please log in');

// One answer for a wrong email and a wrong password.
const loginFailed = () =>
  apiError(HttpStatus.UNAUTHORIZED, 'LOGIN_FAILED', 'Wrong email or password');

export const toStaff = ({ role, email }: StaffUser): StaffResponse => ({
  role,
  email: role === 'DEMO' ? null : email,
});

/** Starting, finding and ending staff sessions. */
@Injectable()
export class AuthService {
  constructor(private readonly em: EntityManager) {}

  async login(email: string, password: string): Promise<StartedSession> {
    const user = await this.em.findOne(StaffUser, { email: normalizeEmail(email) });
    // Compared even without an account, so that both take the same time.
    const matches = await verifyPassword(password, user?.passwordHash ?? null);
    if (!user || !matches) throw loginFailed();
    return this.start(user);
  }

  /** "Look around": a session of the demo account, which needs no password. */
  async enterDemo(): Promise<StartedSession> {
    return this.start(await this.demoUser());
  }

  /** The account of a session that has not ended, or null. */
  async findUser(token: string | undefined): Promise<StaffUser | null> {
    if (!token || !isSessionToken(token)) return null;
    const session = await this.em.findOne(
      StaffSession,
      { tokenHash: hashSessionToken(token), expiresAt: { $gt: new Date() } },
      { populate: ['user'] },
    );
    return session?.user ?? null;
  }

  async end(token: string | undefined): Promise<void> {
    if (!token || !isSessionToken(token)) return;
    await this.em.nativeDelete(StaffSession, { tokenHash: hashSessionToken(token) });
  }

  // Found by its role, never by its email alone, so that the button cannot open another
  // account. Made on first use.
  private async demoUser(): Promise<StaffUser> {
    const existing = await this.em.findOne(StaffUser, { role: 'DEMO' });
    if (existing) return existing;
    try {
      const fork = this.em.fork();
      fork.create(StaffUser, { email: DEMO_EMAIL, role: 'DEMO', passwordHash: null });
      await fork.flush();
    } catch (error) {
      // Another first visitor made it a moment ago.
      if (!(error instanceof UniqueConstraintViolationException)) throw error;
    }
    return this.em.findOneOrFail(StaffUser, { role: 'DEMO' });
  }

  // Always a new token: one sent by the browser is never adopted.
  private async start(user: StaffUser): Promise<StartedSession> {
    const token = newSessionToken();
    this.em.create(StaffSession, {
      tokenHash: hashSessionToken(token),
      user,
      expiresAt: new Date(Date.now() + SESSION_MS),
    });
    await this.em.flush();
    return { token, staff: toStaff(user) };
  }
}
