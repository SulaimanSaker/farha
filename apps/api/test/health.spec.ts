import type { INestApplication } from '@nestjs/common';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { readEnv } from '../src/config/env.js';
import { createApp } from '../src/create-app.js';
import { startSilentRelay } from './silent-relay.js';

// Nothing listens on port 1, so this database can never be reached.
const UNREACHABLE_DATABASE = 'postgresql://nobody:nothing@127.0.0.1:1/farha';

let app: INestApplication | undefined;

afterEach(async () => {
  await app?.close();
  app = undefined;
});

async function getHealth(databaseUrl: string) {
  app = await createApp(
    { databaseUrl, host: '127.0.0.1', port: 0, trustedProxies: [] },
    { logger: false },
  );
  await app.listen(0, '127.0.0.1');
  const { port } = app.getHttpServer().address() as AddressInfo;
  const url = `http://127.0.0.1:${port}`;
  const response = await fetch(`${url}/health`);
  return { url, status: response.status, body: await response.json() };
}

describe('GET /health', () => {
  it('succeeds when the database is reachable', async () => {
    // Needs a running PostgreSQL: see "pnpm db:up". It is never skipped.
    const { databaseUrl } = readEnv(process.env);

    expect(await getHealth(databaseUrl)).toMatchObject({
      status: 200,
      body: { status: 'ok', database: 'up' },
    });
  });

  it('answers 503 instead of waiting when an open connection goes silent', async () => {
    const relay = await startSilentRelay(readEnv(process.env).databaseUrl);
    try {
      const first = await getHealth(relay.databaseUrl);
      relay.goSilent();
      const second = await fetch(`${first.url}/health`, { signal: AbortSignal.timeout(8000) });

      expect([first.status, second.status]).toEqual([200, 503]);
    } finally {
      relay.close();
    }
  }, 15_000);

  it('answers 503 without details when the database is unreachable', async () => {
    expect(await getHealth(UNREACHABLE_DATABASE)).toMatchObject({
      status: 503,
      body: { status: 'error', database: 'down' },
    });
  });
});
