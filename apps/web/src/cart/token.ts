// The cookie that holds the secret of the visitor's gift box. Server only.
import { cookies } from 'next/headers';

export const BOX_COOKIE = 'farha_box';
// As long as the API keeps a box.
const MAX_AGE_SECONDS = 30 * 24 * 60 * 60;
// What the API issues. Anything else is not sent on.
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export async function readBoxToken(): Promise<string | null> {
  const value = (await cookies()).get(BOX_COOKIE)?.value;
  return value && TOKEN.test(value) ? value : null;
}

/** Only a server action may call this: pages cannot set cookies. */
export async function saveBoxToken(token: string): Promise<void> {
  (await cookies()).set(BOX_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    // Browsers also accept this from 127.0.0.1 and localhost without HTTPS.
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MAX_AGE_SECONDS,
  });
}
