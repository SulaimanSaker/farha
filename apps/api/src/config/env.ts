import { isIP } from 'node:net';

export interface Env {
  databaseUrl: string;
  host: string;
  port: number;
  trustedProxies: string[];
  /** Absent without Stripe keys: the shop runs, and orders cannot be paid. */
  stripe?: StripeSettings;
  /** Absent without an OpenAI key: the shop runs, and Farfoor does not answer. */
  farfoor?: FarfoorSettings;
}

export interface FarfoorSettings {
  apiKey: string;
  /** Messages a day for the whole shop. */
  dailyLimit: number;
}

export interface StripeSettings {
  secretKey: string;
  webhookSecret: string;
  /** Where Stripe sends the shopper back: the web app's address, without a path. */
  webUrl: string;
}

// Local only by default, so a development API is not offered to the whole network.
const DEFAULT_HOST = '127.0.0.1';
const DEFAULT_PORT = 3001;
// The web server on the same computer.
const DEFAULT_TRUSTED_PROXIES = 'loopback';
// Where "pnpm dev:web" is opened.
const DEFAULT_WEB_URL = 'http://localhost:3000';
// Only test keys, so that no real money can ever move.
const TEST_SECRET_KEY = /^(sk|rk)_test_\w+$/;
const WEBHOOK_SECRET = /^whsec_\S+$/;
const DEFAULT_FARFOOR_DAILY_LIMIT = 300;
const MAX_FARFOOR_DAILY_LIMIT = 100_000;
// Names Express understands for groups of private addresses.
const ADDRESS_GROUPS = new Set(['loopback', 'linklocal', 'uniquelocal']);

/**
 * Reads and validates the configuration, reporting every problem at once.
 * Messages never include values, because they can contain passwords.
 */
export function readEnv(source: NodeJS.ProcessEnv): Env {
  const problems: string[] = [];

  const databaseUrl = source['DATABASE_URL'] ?? '';
  if (!databaseUrl) {
    problems.push('DATABASE_URL is required');
  } else if (!isPostgresUrl(databaseUrl)) {
    problems.push('DATABASE_URL must look like postgresql://user:password@host:port/database');
  }

  const host = source['API_HOST'] || DEFAULT_HOST;

  const port = Number(source['PORT'] || DEFAULT_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    problems.push('PORT must be a whole number from 1 to 65535');
  }

  const trustedProxies = (source['TRUSTED_PROXIES'] || DEFAULT_TRUSTED_PROXIES)
    .split(',')
    .map((entry) => entry.trim());
  if (!trustedProxies.every(isTrustable)) {
    problems.push(
      'TRUSTED_PROXIES must list addresses, ranges, or loopback, linklocal, uniquelocal',
    );
  }

  const stripe = readStripe(source, problems);
  const farfoor = readFarfoor(source, problems);

  if (problems.length > 0) {
    throw new Error(`Invalid configuration (see .env.example): ${problems.join('; ')}`);
  }
  return {
    databaseUrl,
    host,
    port,
    trustedProxies,
    ...(stripe && { stripe }),
    ...(farfoor && { farfoor }),
  };
}

function readFarfoor(source: NodeJS.ProcessEnv, problems: string[]): FarfoorSettings | undefined {
  const apiKey = source['OPENAI_API_KEY'] ?? '';
  const dailyLimit = Number(source['FARFOOR_DAILY_LIMIT'] || DEFAULT_FARFOOR_DAILY_LIMIT);
  if (!Number.isInteger(dailyLimit) || dailyLimit < 1 || dailyLimit > MAX_FARFOOR_DAILY_LIMIT) {
    problems.push(
      `FARFOOR_DAILY_LIMIT must be a whole number from 1 to ${MAX_FARFOOR_DAILY_LIMIT}`,
    );
  }
  if (!apiKey) return undefined;

  if (/\s/.test(apiKey)) problems.push('OPENAI_API_KEY must not hold spaces');
  return { apiKey, dailyLimit };
}

/** Both keys or neither. */
function readStripe(source: NodeJS.ProcessEnv, problems: string[]): StripeSettings | undefined {
  const secretKey = source['STRIPE_SECRET_KEY'] ?? '';
  const webhookSecret = source['STRIPE_WEBHOOK_SECRET'] ?? '';
  const web = URL.parse(source['WEB_URL'] || DEFAULT_WEB_URL);
  const isWeb = web !== null && (web.protocol === 'http:' || web.protocol === 'https:');
  if (!isWeb || web.href !== `${web.origin}/`) {
    problems.push('WEB_URL must be an address such as https://shop.example, without a path');
  }
  if (!secretKey && !webhookSecret) return undefined;

  if (!TEST_SECRET_KEY.test(secretKey)) {
    problems.push('STRIPE_SECRET_KEY must be a test key, starting with sk_test_ or rk_test_');
  }
  if (!WEBHOOK_SECRET.test(webhookSecret)) {
    problems.push('STRIPE_WEBHOOK_SECRET must be a signing secret, starting with whsec_');
  }
  return { secretKey, webhookSecret, webUrl: web?.origin ?? '' };
}

/** An address, a range such as 10.0.0.0/8, or one of the named groups. */
function isTrustable(entry: string): boolean {
  if (ADDRESS_GROUPS.has(entry)) return true;
  const [address = '', prefix, ...rest] = entry.split('/');
  const version = isIP(address);
  if (version === 0 || rest.length > 0) return false;
  if (prefix === undefined) return true;
  // A range of everything would let any visitor claim to be any other.
  const bits = Number(prefix);
  return /^\d+$/.test(prefix) && bits >= 1 && bits <= (version === 4 ? 32 : 128);
}

function isPostgresUrl(value: string): boolean {
  const url = URL.parse(value);
  return (
    url !== null &&
    (url.protocol === 'postgresql:' || url.protocol === 'postgres:') &&
    url.hostname !== '' &&
    url.pathname.length > 1
  );
}
