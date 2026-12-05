import { inspect } from 'node:util';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findOrder } from './actions';

const request = vi.hoisted(() => ({ headers: new Headers() }));

vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => ({ value: 'a'.repeat(43) }) }),
  headers: async () => request.headers,
}));

const typed = { number: 'FR-0123456789', email: 'private@example.com' };
const order = {
  number: typed.number,
  status: 'placed',
  payment: 'paid',
  payable: false,
  totalFils: 100,
  items: [],
};

let logged: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  request.headers = new Headers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function apiAnswers(answer: () => Promise<Response>) {
  const fetch = vi.fn<(url: URL, init: RequestInit) => Promise<Response>>(answer);
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

const answers = (status: number, body: unknown) =>
  apiAnswers(async () => Response.json(body, { status }));

function press(values = typed, lang = 'en') {
  const form = new FormData();
  for (const [name, value] of Object.entries({ ...values, lang })) form.set(name, value);
  return findOrder(null, form);
}

describe('looking for an order', () => {
  it('posts what was typed, never in the address, and without the box', async () => {
    vi.stubEnv('WEB_BEHIND_PROXY', 'true');
    request.headers.set('x-forwarded-for', '203.0.113.7');
    const fetch = answers(200, order);

    const state = await press(typed, 'ar');

    expect(state).toEqual({ values: typed, fields: [], error: null, order });
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url?.href).toBe('http://127.0.0.1:3001/orders/track?lang=ar');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual(typed);
    expect(init?.headers).toEqual({
      'content-type': 'application/json',
      'x-forwarded-for': '203.0.113.7',
    });
  });

  it('marks the fields the API refused', async () => {
    answers(400, { code: 'VALIDATION_FAILED', errors: [{ field: 'email' }, { field: 'other' }] });

    expect(await press()).toEqual({ values: typed, fields: ['email'], error: null, order: null });
  });

  it.each([
    [404, 'ORDER_NOT_FOUND', 'ORDER_NOT_FOUND'],
    [429, 'TOO_MANY_REQUESTS', 'TOO_MANY_REQUESTS'],
    [500, 'INTERNAL_ERROR', 'UNAVAILABLE'],
    [400, 'VALIDATION_FAILED', 'UNAVAILABLE'],
  ])('says why after a %i %s, keeping what was typed', async (status, code, error) => {
    answers(status, { code });

    expect(await press()).toEqual({ values: typed, fields: [], error, order: null });
  });

  it('shows nothing from an answer that is not an order', async () => {
    answers(200, {});

    expect(await press()).toMatchObject({ error: 'UNAVAILABLE', order: null });
  });

  it.each([
    ['fails', async () => Response.json({ message: typed.email }, { status: 500 })],
    ['cannot be reached', async () => Promise.reject(new Error('down'))],
  ])('logs neither value when the API %s', async (_case, answer) => {
    apiAnswers(answer);

    await press();

    expect(logged).toHaveBeenCalled();
    const seen = inspect(logged.mock.calls, { depth: 8 });
    expect(seen).not.toContain(typed.email);
    expect(seen).not.toContain(typed.number);
  });
});
