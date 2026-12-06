import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password.js';

const PASSWORD = 'correct horse battery staple';

describe('password hashes', () => {
  it('are scrypt with the OWASP settings and a salt of their own', async () => {
    const [first, second] = await Promise.all([hashPassword(PASSWORD), hashPassword(PASSWORD)]);

    expect(first).toMatch(/^scrypt\$32768\$8\$3\$[A-Za-z0-9_-]{22}\$[A-Za-z0-9_-]{43}$/);
    expect(second).not.toBe(first);
    expect(first).not.toContain(PASSWORD);
  });

  it('match their password and no other', async () => {
    const hash = await hashPassword(PASSWORD);

    expect(await verifyPassword(PASSWORD, hash)).toBe(true);
    expect(await verifyPassword(`${PASSWORD} `, hash)).toBe(false);
    expect(await verifyPassword(PASSWORD.toUpperCase(), hash)).toBe(false);
  });

  it('match a letter composed in either way', async () => {
    // "é" as one code point, then as "e" followed by an accent.
    const hash = await hashPassword('café au lait, please');

    expect(await verifyPassword('café au lait, please', hash)).toBe(true);
  });

  it('never match when there is no account or the stored text is not a hash', async () => {
    expect(await verifyPassword(PASSWORD, null)).toBe(false);
    expect(await verifyPassword(PASSWORD, 'scrypt$32768$8$3$$')).toBe(false);
  });
});
