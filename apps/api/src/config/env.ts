export interface Env {
  databaseUrl: string;
  host: string;
  port: number;
}

// Local only by default, so a development API is not offered to the whole network.
const DEFAULT_HOST = '127.0.0.1';
const DEFAULT_PORT = 3001;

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

  if (problems.length > 0) {
    throw new Error(`Invalid configuration (see .env.example): ${problems.join('; ')}`);
  }
  return { databaseUrl, host, port };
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
