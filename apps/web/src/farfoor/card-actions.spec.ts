import { inspect } from 'node:util';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { putCard, writeCard } from './card-actions';

const request = vi.hoisted(() => ({ headers: new Headers(), box: null as string | null }));

vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => (request.box ? { value: request.box } : undefined) }),
  headers: async () => request.headers,
}));

const TYPED = 'Dear Private Person, from your secret friend';
const form = { sku: 'MUG-RED', wrap: 'ribbon-box', message: TYPED, quantity: '2' };
const values = { sku: 'MUG-RED', wrap: 'ribbon-box', message: TYPED, quantity: 2 };

let logged: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  request.headers = new Headers();
  request.box = null;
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

function formData(fields: Record<string, string>) {
  const data = new FormData();
  const all = { lang: 'en', product: 'mug', ...form, ...fields };
  for (const [name, value] of Object.entries(all)) data.set(name, value);
  return data;
}

const press = (fields: Record<string, string> = {}) => writeCard(formData(fields));
const use = (suggestion: string) => putCard(formData({ suggestion }));

describe('asking Farfoor for a card message', () => {
  it('sends only the gift and the chosen tags, and offers the message without using it', async () => {
    vi.stubEnv('WEB_BEHIND_PROXY', 'true');
    request.headers.set('x-forwarded-for', '203.0.113.7');
    request.box = 'b'.repeat(43);
    const fetch = answers(200, { message: 'Happy birthday!' });

    const state = await press({ recipient: 'mom', occasion: 'birthday', lang: 'ar' });

    expect(state).toEqual({
      values,
      recipient: 'mom',
      occasion: 'birthday',
      suggestion: 'Happy birthday!',
      used: false,
      error: null,
    });
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url?.href).toBe('http://127.0.0.1:3001/farfoor/card-message?lang=ar');
    expect(JSON.parse(String(init?.body))).toEqual({
      product: 'mug',
      recipient: 'mom',
      occasion: 'birthday',
    });
    expect(init?.headers).toEqual({
      'x-cart-token': request.box,
      'x-forwarded-for': '203.0.113.7',
      'content-type': 'application/json',
    });
  });

  it('sends no tag that is not a slug, and none not chosen', async () => {
    const fetch = answers(200, { message: 'Enjoy!' });

    await press({ recipient: 'Mom!', occasion: '' });

    expect(JSON.parse(String(fetch.mock.calls[0]?.[1].body))).toEqual({
      product: 'mug',
      recipient: null,
      occasion: null,
    });
  });

  it('asks nothing for a gift that is not a slug', async () => {
    const fetch = answers(200, {});

    expect(await press({ product: '../admin' })).toMatchObject({ error: 'PRODUCT_NOT_FOUND' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    ['too long', 'a'.repeat(121)],
    ['on two lines', 'Happy\nbirthday'],
    ['empty', ' '],
    ['not text', 5],
  ])('offers no message that is %s', async (_case, message) => {
    answers(200, { message });

    expect(await press()).toMatchObject({ suggestion: null, error: 'UNAVAILABLE' });
  });

  it.each([
    [429, 'FARFOOR_DAILY_LIMIT', 'FARFOOR_DAILY_LIMIT'],
    [429, 'TOO_MANY_REQUESTS', 'TOO_MANY_REQUESTS'],
    [404, 'PRODUCT_NOT_FOUND', 'PRODUCT_NOT_FOUND'],
    [503, 'FARFOOR_UNAVAILABLE', 'UNAVAILABLE'],
    [400, 'VALIDATION_FAILED', 'UNAVAILABLE'],
  ])('says why after a %i %s, keeping the form', async (status, code, error) => {
    answers(status, { code });

    expect(await press()).toEqual({
      values,
      recipient: '',
      occasion: '',
      suggestion: null,
      used: false,
      error,
    });
  });

  it('logs nothing typed when the API fails', async () => {
    apiAnswers(async () => Promise.reject(new Error('down')));

    await press();

    expect(logged).toHaveBeenCalled();
    expect(inspect(logged.mock.calls, { depth: 8 })).not.toContain(TYPED);
  });
});

describe('using the message without JavaScript', () => {
  it('puts the suggestion in the card, asking nothing', async () => {
    const fetch = answers(200, {});

    const state = await use('Happy birthday!');

    expect(state).toMatchObject({
      values: { ...values, message: 'Happy birthday!' },
      suggestion: null,
      used: true,
      error: null,
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('keeps what was typed when the suggestion sent back would not fit a card', async () => {
    const state = await use('a'.repeat(121));

    expect(state).toMatchObject({ values, used: false });
  });
});
