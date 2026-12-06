// The cookie that holds the secret of a staff session (ADR 0015). Server only.
import { cookies } from 'next/headers';

export const STAFF_COOKIE = 'farha_staff';
// As long as the API keeps a session.
const MAX_AGE_SECONDS = 8 * 60 * 60;
// What the API issues. Anything else is not sent on.
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

const options = () =>
  ({
    httpOnly: true,
    // Not sent with anything another site starts, a link to the dashboard included.
    sameSite: 'strict',
    // Browsers also accept this from 127.0.0.1 and localhost without HTTPS.
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  }) as const;

export async function readStaffToken(): Promise<string | null> {
  const value = (await cookies()).get(STAFF_COOKIE)?.value;
  return value && TOKEN.test(value) ? value : null;
}

/** Only a server action may call these two: pages cannot set cookies. */
export async function saveStaffToken(token: string): Promise<void> {
  (await cookies()).set(STAFF_COOKIE, token, { ...options(), maxAge: MAX_AGE_SECONDS });
}

export async function forgetStaffToken(): Promise<void> {
  (await cookies()).set(STAFF_COOKIE, '', { ...options(), maxAge: 0 });
}
