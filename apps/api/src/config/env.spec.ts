import { describe, expect, it } from 'vitest';
import { readEnv } from './env.js';

const DATABASE_URL = 'postgresql://user:secret-password@127.0.0.1:5432/farha';

describe('readEnv', () => {
  it('reads valid configuration', () => {
    expect(readEnv({ DATABASE_URL, PORT: '4000' })).toEqual({
      databaseUrl: DATABASE_URL,
      host: '127.0.0.1',
      port: 4000,
      trustedProxies: ['loopback'],
    });
  });

  it('uses port 3001 when PORT is not set', () => {
    expect(readEnv({ DATABASE_URL }).port).toBe(3001);
  });

  it('listens where API_HOST says', () => {
    expect(readEnv({ DATABASE_URL, API_HOST: '0.0.0.0' }).host).toBe('0.0.0.0');
  });

  it('reads which proxies to trust', () => {
    const TRUSTED_PROXIES = 'uniquelocal, 10.0.0.7,172.18.0.0/16, fd00::/8';

    expect(readEnv({ DATABASE_URL, TRUSTED_PROXIES }).trustedProxies).toEqual([
      'uniquelocal',
      '10.0.0.7',
      '172.18.0.0/16',
      'fd00::/8',
    ]);
  });

  it.each([
    'all',
    'true',
    '1',
    '10.0.0.0/0',
    '10.0.0.0/33',
    '10.0.0.0/8/8',
    '10.0.0.0/',
    'loopback,',
  ])('rejects trusting "%s"', (TRUSTED_PROXIES) => {
    expect(() => readEnv({ DATABASE_URL, TRUSTED_PROXIES })).toThrow('TRUSTED_PROXIES must');
  });

  it('fails when DATABASE_URL is missing', () => {
    expect(() => readEnv({})).toThrow('DATABASE_URL is required');
  });

  it.each([
    'not a url',
    'mysql://user@host/db',
    'postgresql://user@host',
    'postgresql:farha',
    'postgresql:///farha',
  ])('rejects the database address "%s"', (value) => {
    expect(() => readEnv({ DATABASE_URL: value })).toThrow('DATABASE_URL must look like');
  });

  it.each(['0', '70000', '3.5', 'abc'])('rejects the port "%s"', (PORT) => {
    expect(() => readEnv({ DATABASE_URL, PORT })).toThrow('PORT must be');
  });

  it('reports every problem without revealing values', () => {
    const read = () => readEnv({ DATABASE_URL: 'mysql://user:secret-password@host/db', PORT: 'x' });

    expect(read).toThrow(/DATABASE_URL.*PORT/);
    expect(read).not.toThrow(/secret-password/);
  });
});
