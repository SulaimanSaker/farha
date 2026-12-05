// What really goes to Stripe and comes back, with a server of this test's own in its place.
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { describeError } from '../common/describe-error.js';
import { GatewayError } from './payment-gateway.js';
import { StripeGateway } from './stripe-gateway.js';

interface Request {
  method: string;
  path: string;
  fields: Record<string, string>;
}

let server: Server;
let gateway: StripeGateway;
const requests: Request[] = [];
let answer: { status: number; body: object };

const session = {
  id: 'cs_test_1',
  object: 'checkout.session',
  status: 'open',
  payment_status: 'unpaid',
  amount_total: 26000,
  currency: 'aed',
  payment_intent: null,
  url: 'https://checkout.stripe.com/c/pay/cs_test_1',
  expires_at: 1_800_000_000,
};

beforeAll(async () => {
  server = createServer((request, response) => {
    let body = '';
    request.on('data', (part: Buffer) => (body += part.toString()));
    request.on('end', () => {
      requests.push({
        method: request.method ?? '',
        path: request.url ?? '',
        fields: Object.fromEntries(new URLSearchParams(body)),
      });
      response.writeHead(answer.status, { 'content-type': 'application/json' });
      response.end(JSON.stringify(answer.body));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  gateway = new StripeGateway('sk_test_standin', { host: '127.0.0.1', port, protocol: 'http' });
});

afterAll(() => {
  server.close();
});

beforeEach(() => {
  requests.length = 0;
  answer = { status: 200, body: session };
});

const refuse = (code: string, message = 'No', status = 400) => {
  answer = { status, body: { error: { type: 'invalid_request_error', code, message } } };
};

describe('StripeGateway', () => {
  it('asks for a card page in dirhams, with nothing about people', async () => {
    const made = await gateway.createSession({
      orderNumber: 'FR-0123456789',
      lang: 'en',
      lines: [{ name: 'Cozy candle set (Berry)', unitFils: 13000, quantity: 2 }],
      expiresAt: new Date(1_800_000_000_999),
      successUrl: 'http://shop.test/en/orders/FR-0123456789?payment=return',
      cancelUrl: 'http://shop.test/en/orders/FR-0123456789?payment=cancelled',
    });

    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({ method: 'POST', path: '/v1/checkout/sessions' });
    // Every field that is sent: nothing else leaves the shop.
    expect(requests[0]?.fields).toEqual({
      mode: 'payment',
      'allowed_payment_method_types[0]': 'card',
      'wallet_options[link][display]': 'never',
      'adaptive_pricing[enabled]': 'false',
      locale: 'en',
      client_reference_id: 'FR-0123456789',
      'payment_intent_data[description]': 'Order FR-0123456789',
      'line_items[0][price_data][currency]': 'aed',
      'line_items[0][price_data][unit_amount]': '13000',
      'line_items[0][price_data][product_data][name]': 'Cozy candle set (Berry)',
      'line_items[0][quantity]': '2',
      expires_at: '1800000000',
      success_url: 'http://shop.test/en/orders/FR-0123456789?payment=return',
      cancel_url: 'http://shop.test/en/orders/FR-0123456789?payment=cancelled',
    });
    expect(made).toEqual({
      id: 'cs_test_1',
      status: 'open',
      paid: false,
      amountTotal: 26000,
      currency: 'aed',
      paymentIntentId: null,
      url: session.url,
      expiresAt: new Date(1_800_000_000_000),
    });
  });

  it('asks for the page in the language of the shopper', async () => {
    await gateway.createSession({
      orderNumber: 'FR-0123456789',
      lang: 'ar',
      lines: [{ name: 'Gift', unitFils: 100, quantity: 1 }],
      expiresAt: new Date(1_800_000_000_000),
      successUrl: 'http://shop.test/ar',
      cancelUrl: 'http://shop.test/ar',
    });

    expect(requests[0]?.fields['locale']).toBe('ar');
  });

  it('reads and closes a page', async () => {
    await gateway.findSession('cs_test_1');
    await gateway.expireSession('cs_test_1');

    expect(requests.map(({ method, path }) => `${method} ${path}`)).toEqual([
      'GET /v1/checkout/sessions/cs_test_1',
      'POST /v1/checkout/sessions/cs_test_1/expire',
    ]);
  });

  it('sends a whole payment back', async () => {
    answer = { status: 200, body: { id: 're_1', status: 'succeeded' } };

    await gateway.refund('pi_1');

    expect(requests[0]).toMatchObject({
      path: '/v1/refunds',
      fields: { payment_intent: 'pi_1' },
    });
    expect(Object.keys(requests[0]?.fields ?? {})).toEqual(['payment_intent']);
  });

  it('counts a payment already sent back as sent back', async () => {
    refuse('charge_already_refunded');

    await expect(gateway.refund('pi_1')).resolves.toBeUndefined();
  });

  it.each(['failed', 'canceled'])('does not count a refund that %s', async (status) => {
    answer = { status: 200, body: { id: 're_1', status } };

    await expect(gateway.refund('pi_1')).rejects.toMatchObject({ code: `refund_${status}` });
  });

  it.each([
    [
      'createSession',
      () =>
        gateway.createSession({
          orderNumber: 'FR-0123456789',
          lang: 'en',
          lines: [{ name: 'Gift', unitFils: 100, quantity: 1 }],
          expiresAt: new Date(),
          successUrl: 'http://shop.test/en',
          cancelUrl: 'http://shop.test/en',
        }),
    ],
    ['findSession', () => gateway.findSession('cs_test_1')],
    ['refund', () => gateway.refund('pi_1')],
  ])('keeps Stripe words out of a failed %s', async (_case, ask) => {
    refuse('resource_missing', 'secret words sk_test_standin sender@example.com');

    const error = await ask().then(
      () => null,
      (thrown: unknown) => thrown,
    );

    expect(error).toBeInstanceOf(GatewayError);
    expect(error).toMatchObject({ code: 'resource_missing' });
    // Nothing the web framework would take for an answer to send on.
    expect(error).not.toHaveProperty('statusCode');
    const seen = `${describeError(error)} ${JSON.stringify(error)} ${(error as Error).stack}`;
    expect(seen).not.toContain('secret words');
    expect(seen).not.toContain('sender@example.com');
  });
});
