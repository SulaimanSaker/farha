import type { AddressInfo } from 'node:net';
import { createApp } from '../src/create-app.js';

/** Starts the application on a free port. */
export async function startApp(databaseUrl: string, { trustedProxies = ['loopback'] } = {}) {
  const app = await createApp(
    { databaseUrl, host: '127.0.0.1', port: 0, trustedProxies },
    { logger: false },
  );
  await app.listen(0, '127.0.0.1');
  const { port } = app.getHttpServer().address() as AddressInfo;
  return { app, origin: `http://127.0.0.1:${port}` };
}
