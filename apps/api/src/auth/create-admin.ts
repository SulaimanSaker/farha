// Makes an admin account. There is no default account and no way to make one over HTTP.
import type { EntityManager } from '@mikro-orm/postgresql';
import { isEmail } from 'class-validator';
import { countCharacters } from '../common/text.js';
import {
  DEMO_EMAIL,
  MAX_PASSWORD_CHARACTERS,
  MAX_STAFF_EMAIL_CHARACTERS,
  MIN_PASSWORD_CHARACTERS,
  normalizeEmail,
} from './auth-limits.js';
import { StaffUser } from './entities/index.js';
import { hashPassword } from './password.js';

/** Why an account was not made, in words safe to show: they never hold what was typed. */
export class AccountError extends Error {}

export async function createAdmin(
  em: EntityManager,
  typedEmail: string,
  password: string,
): Promise<void> {
  const email = normalizeEmail(typedEmail);
  if (!isEmail(email) || email.length > MAX_STAFF_EMAIL_CHARACTERS || email === DEMO_EMAIL) {
    throw new AccountError('That is not an email address an admin can have.');
  }
  const length = countCharacters(password.normalize('NFC'));
  if (length < MIN_PASSWORD_CHARACTERS || length > MAX_PASSWORD_CHARACTERS) {
    throw new AccountError(
      `The password must have ${MIN_PASSWORD_CHARACTERS} to ${MAX_PASSWORD_CHARACTERS} characters.`,
    );
  }
  // Not changed here: running the command again must not take an account over.
  if ((await em.count(StaffUser, { email })) > 0) {
    throw new AccountError('There is already an account with this email.');
  }
  em.create(StaffUser, { email, role: 'ADMIN', passwordHash: await hashPassword(password) });
  await em.flush();
}
