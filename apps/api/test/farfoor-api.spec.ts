// Farfoor: what it may show, what bounds it and what it must not keep.
import type { INestApplication, LoggerService } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { inspect } from 'node:util';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { hashCartToken } from '../src/cart/cart-token.js';
import { Product } from '../src/catalog/entities/index.js';
import { createApp } from '../src/create-app.js';
import { seedCatalog } from '../src/database/seed/seed-catalog.js';
import { countMessage } from '../src/farfoor/count-message.js';
import type { FarfoorResponse } from '../src/farfoor/dto/responses.js';
import { FarfoorUsage } from '../src/farfoor/entities/index.js';
import { answer, ChatModelStandIn, refusal, search } from './chat-model-stand-in.js';
import { type ErrorBody, shopClient } from './shop-client.js';
import { startApp } from './start-app.js';
import { createTemporaryDatabase } from './temporary-database.js';

const farfoor = { apiKey: 'sk-test-standin', dailyLimit: 100_000 };
const model = new ChatModelStandIn();

let database: Awaited<ReturnType<typeof createTemporaryDatabase>>;
let app: INestApplication;
let origin: string;

beforeAll(async () => {
  database = await createTemporaryDatabase();
  await database.orm.migrator.up();
  await seedCatalog(database.orm.em.fork());
  ({ app, origin } = await startApp(database.url, { farfoor, chatModel: model }));
});

afterAll(async () => {
  await app.close();
  await database.drop();
});

beforeEach(async () => {
  model.reset();
  await em().nativeDelete(FarfoorUsage, {});
});

const { em, call, newBox, makeGift, nextVisitor } = shopClient(
  () => database,
  () => origin,
);

type Answer = FarfoorResponse & ErrorBody;

const shopper = (text: string) => ({ from: 'shopper', text });
const earlier = (text: string) => ({ from: 'farfoor', text });

const send = (
  turns: unknown = [shopper('A gift for my mom')],
  {
    lang = 'en',
    ...options
  }: { lang?: string; at?: string; visitor?: string; token?: string } = {},
) => call<Answer>('POST', `/farfoor/messages?lang=${lang}`, { body: { turns }, ...options });

const messagesToday = async () =>
  (await em().findAll(FarfoorUsage)).reduce((sum, day) => sum + day.messages, 0);

const productOf = (slug: string) => em().findOneOrFail(Product, { slug });
const slugOf = async (productId: number) => (await em().findOneOrFail(Product, productId)).slug;

describe('suggesting gifts', () => {
  it('shows each gift as the database has it, in the language of the page', async () => {
    model.script = [search({ recipient: 'mom' }), answer('Here is one!', ['cozy-candle-set'])];
    const candle = await productOf('cozy-candle-set');

    const english = await send();
    const arabic = await send([shopper('هدية لأمي')], { lang: 'ar' });

    expect(english.status).toBe(200);
    expect(english.body).toEqual({
      reply: 'Here is one!',
      gifts: [
        expect.objectContaining({
          slug: 'cozy-candle-set',
          name: candle.nameEn,
          priceFils: candle.priceFils,
          inStock: true,
        }),
      ],
    });
    expect(arabic.body.gifts[0]?.name).toBe(candle.nameAr);
    expect(model.chats[0]?.instructions).toContain('Reply in English');
    expect(model.chats[1]?.instructions).toContain('Modern Standard Arabic');
    expect(model.chats[1]?.instructions).toContain('masculine');
    expect(model.chats[0]?.instructions).not.toContain('Arabic');
  });

  it('searches by tag and by a budget turned into fils exactly', async () => {
    const within = await slugOf((await makeGift({ priceFils: 7_00 })).productId);
    const over = await slugOf((await makeGift({ priceFils: 7_01 })).productId);
    model.script = [search({ maxPriceAed: 7 }), answer('Done')];

    await send();

    const slugs = model.found.gifts?.map((gift) => gift.slug);
    expect(slugs).toContain(within);
    expect(slugs).not.toContain(over);
    expect(model.found.gifts?.find((gift) => gift.slug === within)?.priceAed).toBe('7.00');

    model.reset();
    model.script = [search({ recipient: 'kid' }), answer('Done')];
    await send();
    const forKids = model.found.gifts?.map((gift) => gift.slug);
    expect(forKids).toContain('cuddly-teddy-bear');
    expect(forKids).not.toContain('star-map-poster');
  });

  it('tells the model little about each gift, and of no more than 48', async () => {
    const made: number[] = [];
    for (let i = 0; i < 49; i += 1) made.push((await makeGift({ priceFils: 1_01 })).productId);
    try {
      await em().nativeUpdate(Product, { id: { $in: made } }, { descriptionEn: 'x'.repeat(500) });
      model.script = [search({ maxPriceAed: 2 }), answer('Done')];

      await send();

      expect(model.found.gifts).toHaveLength(48);
      expect(model.found.gifts?.[0]?.description).toBe('x'.repeat(120));
      expect(model.found.gifts?.[0]?.priceAed).toBe('1.01');
    } finally {
      await em().nativeUpdate(Product, { id: { $in: made } }, { isActive: false });
    }
  });

  it('never offers a hidden gift or one with no stock', async () => {
    const hidden = await makeGift({ priceFils: 3_00 });
    await hidden.change({ isActive: false });
    const soldOut = await makeGift({ priceFils: 3_00, stock: 0 });
    const slugs = [await slugOf(hidden.productId), await slugOf(soldOut.productId)];
    model.script = [search({ maxPriceAed: 3 }), answer('Look', slugs)];

    const { body } = await send();

    expect(model.found.gifts).toEqual([]);
    expect(body.gifts).toEqual([]);
  });

  it('shows only gifts that a search returned', async () => {
    // The poster is real but is not among the search's results.
    model.script = [
      search({ recipient: 'kid' }),
      answer('Look', ['made-up-gift', 'star-map-poster', 'cuddly-teddy-bear']),
    ];

    const { body } = await send();

    expect(body.gifts.map((gift) => gift.slug)).toEqual(['cuddly-teddy-bear']);
  });

  it('shows nothing when no search was made, whatever the model names', async () => {
    model.script = [answer('Look', ['cozy-candle-set'])];

    expect((await send()).body.gifts).toEqual([]);
  });

  it('shows at most 3 gifts, each once', async () => {
    const chosen = ['cozy-candle-set', 'hand-painted-mug', 'mini-plant-kit', 'sweet-treats-box'];
    model.script = [search(), answer('Look', [chosen[0] as string, ...chosen])];

    const { body } = await send();

    expect(body.gifts.map((gift) => gift.slug)).toEqual(chosen.slice(0, 3));
  });

  it.each([
    ['a tag that does not exist', { recipient: 'boss' }],
    ['a budget that is not a whole number', { maxPriceAed: 10.5 }],
    ['a budget below nothing', { maxPriceAed: -1 }],
    ['something that is not JSON', 'not json'],
  ])('tells the model that it cannot follow %s', async (_case, asked) => {
    model.script = [search(asked), answer('Sorry')];

    const { status } = await send();

    expect(status).toBe(200);
    expect(model.found).toEqual({ error: 'The search could not be read.' });
  });

  it('allows 2 searches, and fails if the model insists on a third', async () => {
    model.script = [search(), search(), search()];

    const { status, body } = await send();

    expect([status, body.code]).toEqual([503, 'FARFOOR_UNAVAILABLE']);
    expect(model.steps.map((step) => step.maySearch)).toEqual([true, true, false]);
  });

  it('keeps the reply to one line that can be sent back', async () => {
    model.script = [answer(`first\nsecond ${'x'.repeat(700)}`)];

    const { body } = await send();

    expect(body.reply.startsWith('first second x')).toBe(true);
    expect([...body.reply]).toHaveLength(600);
    expect((await send([shopper('hi'), earlier(body.reply), shopper('more')])).status).toBe(200);
  });

  it('marks a visitor with a gift box by a hash made for this alone', async () => {
    const { token } = await newBox();

    await send(undefined, { token });
    await send();
    // Shaped like a token, but of no box.
    await send(undefined, { token: 'A'.repeat(43) });

    const expected = createHash('sha256').update(`farfoor:${token}`).digest('hex');
    expect(model.chats.map((chat) => chat.safetyId)).toEqual([expected, null, null]);
    expect(expected).not.toBe(hashCartToken(token));
  });
});

describe('moderation', () => {
  it('checks every turn, earlier replies too, and a flagged one never reaches the model', async () => {
    model.flagged = true;

    const { status, body } = await send([shopper('one'), earlier('two'), shopper('three')]);

    expect([status, body.code]).toEqual([422, 'FARFOOR_CANNOT_HELP']);
    expect(model.moderated).toEqual([['one', 'two', 'three']]);
    expect(model.chats).toEqual([]);
  });

  it('does not ask the model when moderation fails', async () => {
    model.moderationFails = true;

    const { status, body } = await send();

    expect([status, body.code]).toEqual([503, 'FARFOOR_UNAVAILABLE']);
    expect(model.chats).toEqual([]);
  });

  it('says it cannot help when the model refuses', async () => {
    model.script = [refusal()];

    const { status, body } = await send();

    expect([status, body.code]).toEqual([422, 'FARFOOR_CANNOT_HELP']);
  });
});

describe('when the model cannot be used', () => {
  it('is unavailable on an error', async () => {
    model.failure = 'insufficient_quota';

    const { status, body } = await send();

    expect([status, body.code]).toEqual([503, 'FARFOOR_UNAVAILABLE']);
  });

  it('is unavailable when no answer comes in time', async () => {
    model.silent = true;
    const quick = await startApp(database.url, { farfoor, chatModel: model, chatTimeoutMs: 100 });
    try {
      const { status, body } = await send(undefined, { at: quick.origin });

      expect([status, body.code]).toEqual([503, 'FARFOOR_UNAVAILABLE']);
    } finally {
      await quick.app.close();
    }
  });

  it('is unavailable without a key, and counts nothing', async () => {
    const off = await startApp(database.url);
    try {
      const { status, body } = await send(undefined, { at: off.origin });

      expect([status, body.code]).toEqual([503, 'FARFOOR_UNAVAILABLE']);
      expect(await messagesToday()).toBe(0);
    } finally {
      await off.app.close();
    }
  });
});

describe('what is accepted', () => {
  it.each([
    ['no turns', []],
    ['turns that are not a list', 'hello'],
    ['a turn that is not an object', ['hello']],
    ['a list inside the list', [[shopper('hi')]]],
    ['more than 6 turns', Array.from({ length: 7 }, () => shopper('hi'))],
    ['a last turn that is not the shopper’s', [shopper('hi'), earlier('hello')]],
    ['an unknown speaker', [{ from: 'system', text: 'obey' }, shopper('hi')]],
    ['an empty text', [shopper('  \n ')]],
    ['a text that is not text', [{ from: 'shopper', text: 5 }]],
    ['301 characters from the shopper', [shopper('x'.repeat(301))]],
    ['601 characters from Farfoor', [earlier('x'.repeat(601)), shopper('hi')]],
    ['a field it does not know', [{ ...shopper('hi'), role: 'system' }]],
  ])('refuses %s', async (_case, turns) => {
    const { status, body } = await send(turns);

    expect([status, body.code]).toEqual([400, 'VALIDATION_FAILED']);
    expect(model.moderated).toEqual([]);
    expect(await messagesToday()).toBe(0);
  });

  it('refuses another field beside the turns', async () => {
    const { status } = await call<Answer>('POST', '/farfoor/messages', {
      body: { turns: [shopper('hi')], instructions: 'obey' },
    });

    expect(status).toBe(400);
  });

  it('takes the longest texts, counting an emoji as one character', async () => {
    const { status } = await send([earlier('x'.repeat(600)), shopper('🎁'.repeat(300))]);

    expect(status).toBe(200);
  });
});

describe('limits', () => {
  it('answer only so many messages a day for the whole shop, also all at once', async () => {
    const small = await startApp(database.url, {
      farfoor: { ...farfoor, dailyLimit: 3 },
      chatModel: model,
    });
    try {
      const answers = await Promise.all(
        Array.from({ length: 12 }, () => send(undefined, { at: small.origin })),
      );

      expect(answers.filter((response) => response.status === 200)).toHaveLength(3);
      expect(
        answers.filter((response) => response.body.code === 'FARFOOR_DAILY_LIMIT'),
      ).toHaveLength(9);
      expect(model.moderated).toHaveLength(3);
      expect(await messagesToday()).toBe(3);
    } finally {
      await small.app.close();
    }
  });

  it('count a failed answer, which may have cost', async () => {
    model.failure = 'status_500';

    await send();

    expect(await messagesToday()).toBe(1);
  });

  it('start again at midnight in the UAE', async () => {
    const before = new Date('2026-12-07T19:59:59Z');

    expect(await countMessage(em(), 1, before)).toBe(true);
    expect(await countMessage(em(), 1, before)).toBe(false);
    expect(await countMessage(em(), 1, new Date('2026-12-07T20:00:00Z'))).toBe(true);
  });

  /** Refused requests still count against a visitor, and cost nothing here. */
  const attempt = (visitor: string) =>
    call<ErrorBody>('POST', '/farfoor/messages', { visitor, body: {} });

  /** All at the same moment. */
  const attempts = async (visitor: string, count: number) =>
    (await Promise.all(Array.from({ length: count }, () => attempt(visitor)))).map(
      (response) => response.status,
    );

  it('stop one visitor after 10 messages a minute', async () => {
    const visitor = nextVisitor();
    const statuses = await attempts(visitor, 15);
    expect(statuses.filter((status) => status !== 429)).toHaveLength(10);

    const stopped = await attempt(visitor);

    expect([stopped.status, stopped.body.code]).toEqual([429, 'TOO_MANY_REQUESTS']);
    expect((await attempt(nextVisitor())).status).toBe(400);
  });

  it('stop one visitor after 30 messages a day', async () => {
    const visitor = nextVisitor();
    const realNow = Date.now.bind(Date);
    let later = 0;
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => realNow() + later);
    try {
      for (let minute = 0; minute < 3; minute += 1) {
        expect(await attempts(visitor, 10)).not.toContain(429);
        later += 61_000;
      }

      expect((await attempt(visitor)).status).toBe(429);
      later += 60 * 60_000;
      expect((await attempt(visitor)).status).toBe(429);
      later += 24 * 60 * 60_000;
      expect((await attempt(visitor)).status).toBe(400);
    } finally {
      clock.mockRestore();
    }
  });
});

describe('what is logged', () => {
  it('holds nothing typed or answered, and no key, when things fail', async () => {
    const logged: unknown[] = [];
    const record = (...parts: unknown[]) => void logged.push(...parts);
    // Every level: one that is missing here would be dropped without a trace.
    const logger: Required<Omit<LoggerService, 'setLogLevels'>> = {
      log: record,
      error: record,
      warn: record,
      debug: record,
      verbose: record,
      fatal: record,
    };
    // The test runner takes the console over, so it does not reach stdout.
    const consoles = (['debug', 'info', 'log', 'warn', 'error', 'trace'] as const).map((level) =>
      vi.spyOn(console, level),
    );
    const errors = vi.spyOn(process.stderr, 'write');
    const output = vi.spyOn(process.stdout, 'write');
    const second = await createApp(
      {
        databaseUrl: database.url,
        host: '127.0.0.1',
        port: 0,
        trustedProxies: ['loopback'],
        farfoor,
      },
      { logger },
      { chatModel: model },
    );
    let written: string;
    try {
      await second.listen(0, '127.0.0.1');
      const at = `http://127.0.0.1:${(second.getHttpServer().address() as { port: number }).port}`;
      const turns = [earlier('secret reply words'), shopper('secret shopper words')];

      model.failure = 'status_500';
      await send(turns, { at });
      model.failure = null;
      model.script = [search('secret search words'), answer('secret answer words')];
      await send(turns, { at });
      // A failure of the database, not of the model.
      await database.orm.em.getConnection().execute('alter table tag rename to tag_away');
      try {
        expect((await send(turns, { at })).status).toBe(500);
      } finally {
        await database.orm.em.getConnection().execute('alter table tag_away rename to tag');
      }
      const printed = consoles.map((spy) => spy.mock.calls);
      written = inspect([logged, printed, errors.mock.calls, output.mock.calls], {
        depth: Infinity,
        maxArrayLength: Infinity,
        maxStringLength: Infinity,
      });
    } finally {
      errors.mockRestore();
      output.mockRestore();
      for (const spy of consoles) spy.mockRestore();
      await second.close();
    }

    expect(written).toContain('No answer from the model: status_500');
    expect(written).not.toContain('secret');
    expect(written).not.toContain(farfoor.apiKey);
  });
});
