// Passwords are kept only as scrypt hashes (ADR 0015).
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

// One of the settings OWASP's Password Storage Cheat Sheet gives for scrypt. It takes
// 32 MiB a hash, which one small server can spare for several logins at once.
const SETTINGS = { N: 2 ** 15, r: 8, p: 3 };
// Node's own limit is exactly what these settings need, which is not enough room.
const MAX_MEMORY_BYTES = 64 * 1024 * 1024;
const SALT_BYTES = 16;
const KEY_BYTES = 32;

type Settings = typeof SETTINGS;

function derive(password: string, salt: Buffer, settings: Settings): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    // One spelling, so that a terminal and a browser that compose letters differently
    // give the same password.
    scrypt(
      password.normalize('NFC'),
      salt,
      KEY_BYTES,
      { ...settings, maxmem: MAX_MEMORY_BYTES },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}

// The settings are stored with each hash, so that they can be raised later.
const encode = ({ N, r, p }: Settings, salt: Buffer, key: Buffer) =>
  ['scrypt', N, r, p, salt.toString('base64url'), key.toString('base64url')].join('$');

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  return encode(SETTINGS, salt, await derive(password, salt, SETTINGS));
}

// Matches no password. Comparing with it costs what comparing with a real hash costs.
const NO_ACCOUNT = encode(SETTINGS, randomBytes(SALT_BYTES), randomBytes(KEY_BYTES));

/**
 * Whether the password is the one that was hashed. Without a hash, for an unknown email,
 * it takes as long and says no, so that the time does not tell which emails have accounts.
 */
export async function verifyPassword(password: string, hash: string | null): Promise<boolean> {
  const [, N, r, p, salt = '', key = ''] = (hash ?? NO_ACCOUNT).split('$');
  const expected = Buffer.from(key, 'base64url');
  const actual = await derive(password, Buffer.from(salt, 'base64url'), {
    N: Number(N),
    r: Number(r),
    p: Number(p),
  });
  return expected.length === actual.length && timingSafeEqual(actual, expected) && hash !== null;
}
