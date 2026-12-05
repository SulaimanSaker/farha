// Stripe for the browser tests: a payment page of its own, where "Pay" marks the page paid
// and sends the shopper back. It exists only in test code. Needs "pnpm build".
import { createServer } from 'node:http';
import { GatewayError } from '../dist/payments/payment-gateway.js';

/** Serves the pages on `port` and gives the gateway that makes them. */
export async function startStripeStandIn(port) {
  const pages = new Map();

  const find = (id) => {
    const page = pages.get(id);
    if (!page) throw new GatewayError('resource_missing');
    return page;
  };
  // A copy, so that later changes do not reach into an answer already given.
  const state = (page) => ({ ...page });

  const server = createServer((request, response) => {
    const page = pages.get(request.url?.split('/')[2]);
    if (!page) {
      response.writeHead(404).end();
    } else if (request.method === 'POST') {
      Object.assign(page, { status: 'complete', paid: true, url: null });
      page.paymentIntentId = `pi_${page.id}`;
      response.writeHead(303, { location: page.successUrl }).end();
    } else {
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(
        `<!doctype html><title>Stripe stand-in</title>
        <h1>Stripe stand-in</h1><p>${page.amountTotal} ${page.currency}</p>
        <form method="post"><button>Pay</button></form>
        <a href="${page.cancelUrl}">Back</a>`,
      );
    }
  });
  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));

  return {
    async createSession({ lines, expiresAt, successUrl, cancelUrl }) {
      const id = `cs_test_browser_${pages.size + 1}`;
      pages.set(id, {
        id,
        status: 'open',
        paid: false,
        amountTotal: lines.reduce((sum, line) => sum + line.unitFils * line.quantity, 0),
        currency: 'aed',
        paymentIntentId: null,
        // Another site than the shop, as Stripe is, so that the way back is a real one.
        url: `http://localhost:${port}/pay/${id}`,
        expiresAt,
        successUrl,
        cancelUrl,
      });
      return state(find(id));
    },
    async findSession(id) {
      return state(find(id));
    },
    async expireSession(id) {
      const page = find(id);
      if (page.status !== 'open') throw new GatewayError('not_open');
      Object.assign(page, { status: 'expired', url: null });
      return state(page);
    },
    async refund() {},
  };
}
