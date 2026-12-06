// What the login, "Look around" and logout forms send back.
import type { Dictionary } from '../i18n/dictionaries/en';

export type LoginError = keyof Dictionary['loginErrors'];

export type LoginState = null | {
  /** What was typed, so that a form without JavaScript can show it again. Never the password. */
  email: string;
  error: LoginError;
};

export type LogoutState = null | { failed: true };
