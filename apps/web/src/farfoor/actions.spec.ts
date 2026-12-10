import { inspect } from 'node:util';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { askFarfoor } from './actions';
import { NOTHING_TYPED, type Said } from './state';

const request = vi.hoisted(() => ({ headers: new Headers(), box: null as string | null }));

vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => (request.box ? { value: request.box } : undefined) }),
  headers: async () => request.headers,
}));

const mug = {
  slug: 'hand-painted-mug',
  name: 'Hand-painted mug',
  priceFils: 65_00,
  image: { path: '/images/products/hand-painted-mug.svg', alt: 'A mug' },
  inStock: true,
};
const earlier: Said[] = [
  { from: 'shopper', text: 'A gift for my sister', gifts: [] },
  { from: 'farfoor', text: 'Here is an idea.', gifts: [mug] },
];
const PRIVATE = 'Private Person at 12 Secret Street';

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

function send(fields: Record<string, string>, conversation: unknown = []) {
  const form = new FormData();
  const all = { lang: 'en', conversation: JSON.stringify(conversation), ...fields };
  for (const [name, value] of Object.entries(all)) form.set(name, value);
  return askFarfoor(null, form);
}

const sentBody = (fetch: ReturnType<typeof apiAnswers>) =>
  JSON.parse(String(fetch.mock.calls[0]?.[1].body)) as { turns: object[] };

describe('asking Farfoor', () => {
  it('posts the conversation with the new message, and adds the answer', async () => {
    vi.stubEnv('WEB_BEHIND_PROXY', 'true');
    request.headers.set('x-forwarded-for', '203.0.113.7');
    request.box = 'b'.repeat(43);
    const fetch = answers(200, { reply: 'Try this one.', gifts: [mug] });

    const state = await send({ message: 'Something cheaper', lang: 'ar' }, earlier);

    expect(state).toEqual({
      conversation: [
        ...earlier,
        { from: 'shopper', text: 'Something cheaper', gifts: [] },
        { from: 'farfoor', text: 'Try this one.', gifts: [mug] },
      ],
      typed: NOTHING_TYPED,
      error: null,
      fieldError: null,
    });
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url?.href).toBe('http://127.0.0.1:3001/farfoor/messages?lang=ar');
    expect(init?.method).toBe('POST');
    expect(sentBody(fetch)).toEqual({
      turns: [
        { from: 'shopper', text: 'A gift for my sister' },
        { from: 'farfoor', text: 'Here is an idea.' },
        { from: 'shopper', text: 'Something cheaper' },
      ],
    });
    expect(init?.headers).toEqual({
      'x-cart-token': request.box,
      'x-forwarded-for': '203.0.113.7',
      'content-type': 'application/json',
    });
  });

  it('starts the first message with the quick choices', async () => {
    const fetch = answers(200, { reply: 'Ideas.', gifts: [] });

    await send({ recipient: 'Sister', occasion: '', budget: '50', message: '' });

    expect(sentBody(fetch).turns).toEqual([
      { from: 'shopper', text: expect.stringMatching(/^For: Sister, Budget: up to AED\s50$/) },
    ]);
  });

  it('sends no box it does not have', async () => {
    const fetch = answers(200, { reply: 'Ideas.', gifts: [] });

    await send({ message: 'Hi' });

    expect(fetch.mock.calls[0]?.[1].headers).not.toHaveProperty('x-cart-token');
  });

  it('starts again from a conversation it cannot read', async () => {
    const fetch = answers(200, { reply: 'Ideas.', gifts: [] });

    const state = await send({ message: 'Hi' }, [{ from: 'farfoor', text: 'a'.repeat(601) }]);

    expect(sentBody(fetch).turns).toEqual([{ from: 'shopper', text: 'Hi' }]);
    expect(state?.conversation).toHaveLength(2);
  });

  it('shows only gifts it can read, and a reply on one line', async () => {
    answers(200, { reply: 'One\nline', gifts: [mug, { slug: 'Not a slug' }] });

    const state = await send({ message: 'Hi' });

    expect(state?.conversation.at(-1)).toEqual({ from: 'farfoor', text: 'One line', gifts: [mug] });
  });

  it('starts over without asking the API', async () => {
    const fetch = answers(200, {});

    expect(await send({ intent: 'restart', message: 'Hi' }, earlier)).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('a message that is not sent', () => {
  it.each([
    ['nothing at first', {}, [], 'EMPTY_START'],
    ['nothing later', { recipient: 'Sister' }, earlier, 'EMPTY'],
    ['only spaces', { message: ' \n ' }, earlier, 'EMPTY'],
    ['only invisible marks', { message: '\u200b\u200f\u2066\u2069' }, earlier, 'EMPTY'],
    ['301 characters', { message: 'a'.repeat(301) }, earlier, 'TOO_LONG'],
    [
      'choices and text over 300 characters together',
      { recipient: 'Sister', message: 'a'.repeat(295) },
      [],
      'TOO_LONG_START',
    ],
  ])('is refused with %s, keeping what was typed', async (_case, fields, conversation, why) => {
    const fetch = answers(200, {});

    const state = await send(fields, conversation);

    expect(fetch).not.toHaveBeenCalled();
    expect(state).toMatchObject({ conversation, error: null, fieldError: why });
    const { message = '', ...choices } = fields as Record<string, string>;
    expect(state?.typed).toEqual({ ...NOTHING_TYPED, ...choices, text: message });
  });

  it('is not sent once the conversation is full', async () => {
    const fetch = answers(200, {});
    const full = Array.from({ length: 10 }, () => earlier).flat();

    const state = await send({ message: 'One more' }, full);

    expect(fetch).not.toHaveBeenCalled();
    expect(state).toMatchObject({ conversation: full, error: null, fieldError: null });
  });
});

describe('when Farfoor does not answer', () => {
  it.each([
    [429, 'FARFOOR_DAILY_LIMIT', 'FARFOOR_DAILY_LIMIT'],
    [422, 'FARFOOR_CANNOT_HELP', 'FARFOOR_CANNOT_HELP'],
    [429, 'TOO_MANY_REQUESTS', 'TOO_MANY_REQUESTS'],
    [503, 'FARFOOR_UNAVAILABLE', 'UNAVAILABLE'],
    [400, 'VALIDATION_FAILED', 'UNAVAILABLE'],
  ])(
    'says why after a %i %s, keeping the conversation and the message',
    async (status, code, error) => {
      answers(status, { code });

      const state = await send({ message: 'Hi' }, earlier);

      expect(state).toEqual({
        conversation: earlier,
        typed: { ...NOTHING_TYPED, text: 'Hi' },
        error,
        fieldError: null,
      });
    },
  );

  it.each([
    ['no reply', { gifts: [] }],
    ['an empty reply', { reply: ' ', gifts: [] }],
    ['a reply too long', { reply: 'a'.repeat(601), gifts: [] }],
  ])('shows nothing from an answer with %s', async (_case, body) => {
    answers(200, body);

    expect(await send({ message: 'Hi' })).toMatchObject({ conversation: [], error: 'UNAVAILABLE' });
  });

  it.each([
    ['fails', async () => Response.json({ message: PRIVATE }, { status: 500 })],
    ['cannot be reached', async () => Promise.reject(new Error('down'))],
  ])('logs nothing typed when the API %s', async (_case, answer) => {
    apiAnswers(answer);

    await send({ message: PRIVATE, recipient: PRIVATE }, earlier);

    expect(logged).toHaveBeenCalled();
    const seen = inspect(logged.mock.calls, { depth: 8 });
    expect(seen).not.toContain(PRIVATE);
    expect(seen).not.toContain(earlier[0]?.text);
  });
});
