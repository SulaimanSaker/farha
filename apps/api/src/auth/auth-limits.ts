// Staff accounts and sessions (ADR 0015).

/** `ADMIN` may change things. `DEMO` may only look (ADR 0006). */
export const STAFF_ROLES = ['ADMIN', 'DEMO'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const MIN_PASSWORD_CHARACTERS = 12;
// Room for a long passphrase, without letting anyone have megabytes hashed.
export const MAX_PASSWORD_CHARACTERS = 128;
export const MAX_STAFF_EMAIL_CHARACTERS = 254;

export const SESSION_MS = 8 * 60 * 60 * 1000;

// The account behind "Look around". It has no password, and nobody can receive its mail.
export const DEMO_EMAIL = 'demo@farha.invalid';

/** The one way an email is written, so that capitals do not make another account. */
export const normalizeEmail = (email: string): string => email.trim().toLowerCase();
