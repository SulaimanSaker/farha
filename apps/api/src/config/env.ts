import { isIP } from 'node:net';

export interface Env {
  databaseUrl: string;
  host: string;
  port: number;
  trustedProxies: string[];
}

// Local only by default, so a development API is not offered to the whole network.
const DEFAULT_HOST = '127.0.0.1';
const DEFAULT_PORT = 3001;
// The web server on the same computer.
const DEFAULT_TRUSTED_PROXIES = 'loopback';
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

  if (problems.length > 0) {
    throw new Error(`Invalid configuration (see .env.example): ${problems.join('; ')}`);
  }
  return { databaseUrl, host, port, trustedProxies };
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
