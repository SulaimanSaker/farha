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

  const keys = { STRIPE_SECRET_KEY: 'sk_test_abc123', STRIPE_WEBHOOK_SECRET: 'whsec_abc123' };

  it('reads the Stripe settings, and leaves payment off without keys', () => {
    expect(readEnv({ DATABASE_URL }).stripe).toBeUndefined();
    expect(readEnv({ DATABASE_URL, ...keys }).stripe).toEqual({
      secretKey: 'sk_test_abc123',
      webhookSecret: 'whsec_abc123',
      webUrl: 'http://localhost:3000',
    });
    const WEB_URL = 'https://shop.example/';
    expect(readEnv({ DATABASE_URL, ...keys, WEB_URL }).stripe?.webUrl).toBe('https://shop.example');
  });

  it('reads the Farfoor settings, and leaves it off without a key', () => {
    expect(readEnv({ DATABASE_URL, FARFOOR_DAILY_LIMIT: '5' }).farfoor).toBeUndefined();
    expect(readEnv({ DATABASE_URL, OPENAI_API_KEY: 'sk-abc123' }).farfoor).toEqual({
      apiKey: 'sk-abc123',
      dailyLimit: 300,
    });
    const settings = { OPENAI_API_KEY: 'sk-abc123', FARFOOR_DAILY_LIMIT: '5' };
    expect(readEnv({ DATABASE_URL, ...settings }).farfoor?.dailyLimit).toBe(5);
  });

  it.each(['0', '-1', '2.5', 'many', '100001'])(
    'refuses to start with a daily limit of "%s"',
    (FARFOOR_DAILY_LIMIT) => {
      expect(() => readEnv({ DATABASE_URL, FARFOOR_DAILY_LIMIT })).toThrow('FARFOOR_DAILY_LIMIT');
    },
  );

  it('refuses a key with spaces, without repeating it', () => {
    const read = () => readEnv({ DATABASE_URL, OPENAI_API_KEY: 'sk-abc 123' });

    expect(read).toThrow('OPENAI_API_KEY');
    expect(read).not.toThrow('sk-abc');
  });

  it('accepts a restricted test key', () => {
    const STRIPE_SECRET_KEY = 'rk_test_abc123';
    expect(readEnv({ DATABASE_URL, ...keys, STRIPE_SECRET_KEY }).stripe).toBeDefined();
  });

  it.each(['sk_live_abc123', 'rk_live_abc123', 'pk_test_abc123', 'abc123', 'sk_test_', ''])(
    'refuses to start with the secret key "%s"',
    (STRIPE_SECRET_KEY) => {
      const read = () => readEnv({ DATABASE_URL, ...keys, STRIPE_SECRET_KEY });

      expect(read).toThrow('STRIPE_SECRET_KEY must be a test key');
      expect(read).not.toThrow('abc123');
    },
  );

  it.each(['', 'abc123', 'sk_test_abc123'])(
    'refuses a secret key with the signing secret "%s"',
    (STRIPE_WEBHOOK_SECRET) => {
      expect(() => readEnv({ DATABASE_URL, ...keys, STRIPE_WEBHOOK_SECRET })).toThrow(
        'STRIPE_WEBHOOK_SECRET must be',
      );
    },
  );

  it.each(['shop.example', 'ftp://shop.example', 'http://shop.example/en', 'http://a:b@shop.test'])(
    'refuses the web address "%s"',
    (WEB_URL) => {
      expect(() => readEnv({ DATABASE_URL, WEB_URL })).toThrow('WEB_URL must be');
    },
  );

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
