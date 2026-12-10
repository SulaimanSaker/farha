import type { AddressInfo } from 'node:net';
import type { StandIns } from '../src/app.module.js';
import type { Env } from '../src/config/env.js';
import { createApp } from '../src/create-app.js';

/** Starts the application on a free port. Without `stripe` or `farfoor`, each is off. */
export async function startApp(
  databaseUrl: string,
  {
    trustedProxies = ['loopback'],
    stripe,
    farfoor,
    ...standIns
  }: {
    trustedProxies?: string[];
    stripe?: Env['stripe'];
    farfoor?: Env['farfoor'];
  } & StandIns = {},
) {
  const app = await createApp(
    {
      databaseUrl,
      host: '127.0.0.1',
      port: 0,
      trustedProxies,
      ...(stripe && { stripe }),
      ...(farfoor && { farfoor }),
    },
    { logger: false },
    standIns,
  );
  await app.listen(0, '127.0.0.1');
  const { port } = app.getHttpServer().address() as AddressInfo;
  return { app, origin: `http://127.0.0.1:${port}` };
}
