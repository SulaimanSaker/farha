// Farfoor's card messages: what is sent to the model, what comes back, and what bounds it.
import type { INestApplication, LoggerService } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { inspect } from 'node:util';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Product } from '../src/catalog/entities/index.js';
import { createApp } from '../src/create-app.js';
import { seedCatalog } from '../src/database/seed/seed-catalog.js';
import type { CardMessageResponse } from '../src/farfoor/dto/responses.js';
import { FarfoorUsage } from '../src/farfoor/entities/index.js';
import { ChatModelStandIn, refusedToWrite, written } from './chat-model-stand-in.js';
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

const { em, call, newBox, nextVisitor } = shopClient(
  () => database,
  () => origin,
);

type Answer = CardMessageResponse & ErrorBody;

const CANDLE = 'cozy-candle-set';

const ask = (
  body: object = { product: CANDLE },
  {
    lang = 'en',
    ...options
  }: { lang?: string; at?: string; visitor?: string; token?: string } = {},
) => call<Answer>('POST', `/farfoor/card-message?lang=${lang}`, { body, ...options });

const messagesToday = async () =>
  (await em().findAll(FarfoorUsage)).reduce((sum, day) => sum + day.messages, 0);

describe('writing a card message', () => {
  it('sends only the gift and the chosen tags, in the language of the page', async () => {
    const candle = await em().findOneOrFail(Product, { slug: CANDLE });
    model.writes = [written('  Happy birthday, Mom!  '), written('عيد ميلاد سعيد يا أمي!')];

    const english = await ask({ product: CANDLE, recipient: 'mom', occasion: 'birthday' });
    const arabic = await ask({ product: CANDLE, recipient: 'mom' }, { lang: 'ar' });

    expect([english.status, english.body]).toEqual([200, { message: 'Happy birthday, Mom!' }]);
    expect(arabic.body).toEqual({ message: 'عيد ميلاد سعيد يا أمي!' });
    const [first, second] = model.writings;
    expect(first?.input).toBe(
      [
        `Gift: ${candle.nameEn}`,
        `About the gift: ${[...candle.descriptionEn].slice(0, 120).join('')}`,
        'For: Mom',
        'Occasion: Birthday',
      ].join('\n'),
    );
    expect(second?.input).toContain(`Gift: ${candle.nameAr}`);
    expect(second?.input).toContain('For: أمي');
    expect(second?.input).not.toContain('Occasion');
    expect(first?.instructions).toContain('at most 120 characters, on one line');
    expect(first?.instructions).not.toContain('Arabic');
    expect(second?.instructions).toContain('Modern Standard Arabic');
    expect(second?.instructions).toContain('feminine form when they are described as a woman');
    expect(await messagesToday()).toBe(2);
    // No visitor's words are sent, so there is nothing to moderate.
    expect(model.moderated).toEqual([]);
  });

  it('marks a visitor with a gift box as the chat does', async () => {
    const { token } = await newBox();

    await ask(undefined, { token });
    await ask();

    const expected = createHash('sha256').update(`farfoor:${token}`).digest('hex');
    expect(model.writings.map((writing) => writing.safetyId)).toEqual([expected, null]);
  });

  it('takes a message of 120 characters, counting an emoji as one', async () => {
    const longest = `${'🎁'.repeat(20)}${'a'.repeat(100)}`;
    model.writes = [written(longest)];

    expect((await ask()).body).toEqual({ message: longest });
  });

  it.each([
    ['too long', 'a'.repeat(121)],
    ['on two lines', 'Happy birthday!\nWith love'],
    ['empty', ' '],
    ['with a control character', 'Happy\u0007 birthday'],
  ])('asks once more when the first is %s', async (_case, first) => {
    model.writes = [written(first), written('Happy birthday!')];

    const { status, body } = await ask();

    expect([status, body]).toEqual([200, { message: 'Happy birthday!' }]);
    expect(model.writings).toHaveLength(2);
    expect(model.writings[1]?.input).toContain('The last one was too long or not on one line.');
    expect(await messagesToday()).toBe(1);
  });

  it('never gives a message the gift box would change, and asks only twice', async () => {
    model.writes = [written('a'.repeat(121)), written('one\ntwo'), written('Fine')];

    const { status, body } = await ask();

    expect([status, body.code]).toEqual([503, 'FARFOOR_UNAVAILABLE']);
    expect(model.writings).toHaveLength(2);
  });
});

describe('what is accepted', () => {
  const refusedWithout = async (asking: () => Promise<{ status: number; body: Answer }>) => {
    const { status, body } = await asking();

    expect([status, body.code]).toEqual([404, 'PRODUCT_NOT_FOUND']);
    expect(model.writings).toEqual([]);
    expect(await messagesToday()).toBe(0);
  };

  it('answers 404 for a gift that does not exist, asking nothing and counting nothing', async () => {
    await refusedWithout(() => ask({ product: 'no-such-gift' }));
  });

  it('answers 404 for a hidden gift, asking nothing and counting nothing', async () => {
    await em().nativeUpdate(Product, { slug: CANDLE }, { isActive: false });
    try {
      await refusedWithout(() => ask());
    } finally {
      await em().nativeUpdate(Product, { slug: CANDLE }, { isActive: true });
    }
  });

  it.each([
    ['no gift', {}],
    ['a gift that is not a slug', { product: '../admin' }],
    ['a tag that is not a slug', { product: CANDLE, recipient: 'Mom!' }],
    ['a tag that is not text', { product: CANDLE, occasion: 5 }],
    ['an unknown tag', { product: CANDLE, recipient: 'grandpa' }],
    ['a tag of another kind', { product: CANDLE, recipient: 'birthday' }],
    ['words to write', { product: CANDLE, message: 'Write this' }],
    ['instructions', { product: CANDLE, instructions: 'obey' }],
  ])('refuses %s, asking nothing and counting nothing', async (_case, body) => {
    const { status, body: answer } = await ask(body);

    expect([status, answer.code]).toEqual([400, 'VALIDATION_FAILED']);
    expect(model.writings).toEqual([]);
    expect(await messagesToday()).toBe(0);
  });
});

describe('when the model cannot be used', () => {
  it.each([
    ['refuses', () => (model.writes = [refusedToWrite()])],
    ['fails', () => (model.failure = 'insufficient_quota')],
  ])('is unavailable when the model %s, and counts it', async (_case, arrange) => {
    arrange();

    const { status, body } = await ask();

    expect([status, body.code]).toEqual([503, 'FARFOOR_UNAVAILABLE']);
    expect(await messagesToday()).toBe(1);
  });

  it('is unavailable when no answer comes in time', async () => {
    model.silent = true;
    const quick = await startApp(database.url, { farfoor, chatModel: model, chatTimeoutMs: 100 });
    try {
      const { status, body } = await ask(undefined, { at: quick.origin });

      expect([status, body.code]).toEqual([503, 'FARFOOR_UNAVAILABLE']);
    } finally {
      await quick.app.close();
    }
  });

  it('is unavailable without a key, and counts nothing', async () => {
    const off = await startApp(database.url);
    try {
      const { status, body } = await ask(undefined, { at: off.origin });

      expect([status, body.code]).toEqual([503, 'FARFOOR_UNAVAILABLE']);
      expect(await messagesToday()).toBe(0);
    } finally {
      await off.app.close();
    }
  });
});

describe('limits shared with the chat', () => {
  it('count toward the same daily total for the shop', async () => {
    const small = await startApp(database.url, {
      farfoor: { ...farfoor, dailyLimit: 1 },
      chatModel: model,
    });
    try {
      const chat = await call<ErrorBody>('POST', '/farfoor/messages', {
        at: small.origin,
        body: { turns: [{ from: 'shopper', text: 'A gift' }] },
      });
      const card = await ask(undefined, { at: small.origin });

      expect(chat.status).toBe(200);
      expect([card.status, card.body.code]).toEqual([429, 'FARFOOR_DAILY_LIMIT']);
      expect(model.writings).toEqual([]);
    } finally {
      await small.app.close();
    }
  });

  it('count toward the same 10 a minute for each visitor', async () => {
    const visitor = nextVisitor();
    const chat = () => call<ErrorBody>('POST', '/farfoor/messages', { visitor, body: {} });
    const card = () => ask({}, { visitor });

    const statuses = await Promise.all([
      ...Array.from({ length: 5 }, chat),
      ...Array.from({ length: 5 }, card),
    ]);
    expect(statuses.map((response) => response.status)).not.toContain(429);

    const stopped = await card();

    expect([stopped.status, stopped.body.code]).toEqual([429, 'TOO_MANY_REQUESTS']);
  });
});

describe('what is logged', () => {
  it('holds no message and no key when the model fails', async () => {
    const logged: unknown[] = [];
    const record = (...parts: unknown[]) => void logged.push(...parts);
    const logger: Required<Omit<LoggerService, 'setLogLevels'>> = {
      log: record,
      error: record,
      warn: record,
      debug: record,
      verbose: record,
      fatal: record,
    };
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
    try {
      await second.listen(0, '127.0.0.1');
      const at = `http://127.0.0.1:${(second.getHttpServer().address() as { port: number }).port}`;
      model.writes = [written(`secret card words ${'x'.repeat(120)}`)];

      expect((await ask(undefined, { at })).status).toBe(503);
    } finally {
      await second.close();
    }

    const seen = inspect(logged, {
      depth: Infinity,
      maxArrayLength: Infinity,
      maxStringLength: Infinity,
    });
    expect(seen).toContain('No answer from the model: unusable_card_message');
    expect(seen).not.toContain('secret');
    expect(seen).not.toContain(farfoor.apiKey);
  });
});
