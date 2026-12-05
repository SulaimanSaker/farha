import type { AddressInfo } from 'node:net';
import type { Env } from '../src/config/env.js';
import { createApp } from '../src/create-app.js';
import type { PaymentGateway } from '../src/payments/payment-gateway.js';

/** Starts the application on a free port. Without `stripe`, payments are off. */
export async function startApp(
  databaseUrl: string,
  {
    trustedProxies = ['loopback'],
    stripe,
    gateway,
  }: { trustedProxies?: string[]; stripe?: Env['stripe']; gateway?: PaymentGateway } = {},
) {
  const app = await createApp(
    { databaseUrl, host: '127.0.0.1', port: 0, trustedProxies, ...(stripe && { stripe }) },
    { logger: false },
    gateway,
  );
  await app.listen(0, '127.0.0.1');
  const { port } = app.getHttpServer().address() as AddressInfo;
  return { app, origin: `http://127.0.0.1:${port}` };
}
