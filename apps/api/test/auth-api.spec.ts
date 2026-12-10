// Staff accounts, sessions and the check in front of every /admin address.
import { Controller, Delete, Get, type INestApplication, Patch, Post, Put } from '@nestjs/common';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { DEMO_EMAIL } from '../src/auth/auth-limits.js';
import { createAdmin } from '../src/auth/create-admin.js';
import { deleteExpiredSessions } from '../src/auth/delete-expired-sessions.js';
import { StaffSession, StaffUser } from '../src/auth/entities/index.js';
import { createTemporaryDatabase } from './temporary-database.js';

// Stands in for the dashboard's addresses, with every way of asking. It does nothing, so
// that only the check in front of it decides the answer.
@Controller('admin/probe')
class ProbeController {
  @Get()
  read() {
    return { reached: true };
  }

  @Post()
  create() {
    return { reached: true };
  }

  @Put(':id')
  replace() {
    return { reached: true };
  }

  @Patch(':id')
  change() {
    return { reached: true };
  }

  @Delete(':id')
  remove() {
    return { reached: true };
  }
}

let database: Awaited<ReturnType<typeof createTemporaryDatabase>>;
let app: INestApplication;
let origin: string;

const EMAIL = 'admin@example.com';
const PASSWORD = 'a long password for tests';

beforeAll(async () => {
  database = await createTemporaryDatabase();
  await database.orm.migrator.up();
  const env = {
    databaseUrl: database.url,
    host: '127.0.0.1',
    port: 0,
    trustedProxies: ['loopback'],
  };

  @Module({ imports: [AppModule.register(env)], controllers: [ProbeController] })
  class AppWithProbe {}
  app = await NestFactory.create(AppWithProbe, { logger: false, rawBody: true });
  app.getHttpAdapter().getInstance().set('trust proxy', env.trustedProxies);
  await app.listen(0, '127.0.0.1');
  origin = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
});

afterAll(async () => {
  await app.close();
  await database.drop();
});

const em = () => database.orm.em.fork();

beforeEach(async () => {
  await em().nativeDelete(StaffUser, {});
  await createAdmin(em(), EMAIL, PASSWORD);
});

// Each request comes from its own visitor, so that only the limit tests reach a limit.
let visitors = 0;
const nextVisitor = () => {
  visitors += 1;
  return `10.2.${Math.floor(visitors / 250)}.${(visitors % 250) + 1}`;
};

interface Options {
  token?: string | null;
  body?: unknown;
  visitor?: string;
}

async function call(method: string, path: string, options: Options = {}) {
  const { token, body, visitor = nextVisitor() } = options;
  const response = await fetch(`${origin}${path}`, {
    method,
    headers: {
      'x-forwarded-for': visitor,
      ...(token && { 'x-staff-token': token }),
      ...(body !== undefined && { 'content-type': 'application/json' }),
    },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  return {
    status: response.status,
    token: response.headers.get('x-staff-token'),
    body: (text ? JSON.parse(text) : null) as Record<string, unknown> | null,
  };
}

const login = (email = EMAIL, password = PASSWORD, visitor?: string) =>
  call('POST', '/auth/login', { body: { email, password }, ...(visitor && { visitor }) });

async function adminToken() {
  const { status, token } = await login();
  expect(status).toBe(200);
  return token as string;
}

async function demoToken() {
  const { status, token } = await call('POST', '/auth/demo');
  expect(status).toBe(200);
  return token as string;
}

const me = (token: string | null) => call('GET', '/auth/me', { token });

const expireSessions = () =>
  em().nativeUpdate(StaffSession, {}, { expiresAt: new Date(Date.now() - 1000) });

describe('logging in', () => {
  it('starts a session of 8 hours, keeping only a hash of its token', async () => {
    const before = Date.now();

    const { status, token, body } = await login();

    expect(status).toBe(200);
    expect(body).toEqual({ role: 'ADMIN', email: EMAIL });
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const [session] = await em().find(StaffSession, {});
    expect(session?.tokenHash).not.toBe(token);
    expect(JSON.stringify(session)).not.toContain(token);
    const hours = ((session?.expiresAt.getTime() ?? 0) - before) / 3_600_000;
    expect(hours).toBeGreaterThan(7.99);
    expect(hours).toBeLessThan(8.01);
    expect((await me(token)).body).toEqual({ role: 'ADMIN', email: EMAIL });
  });

  it('keeps no password, only its hash', async () => {
    const user = await em().findOneOrFail(StaffUser, { email: EMAIL });

    expect(user.passwordHash).toMatch(/^scrypt\$/);
    expect(JSON.stringify(user)).not.toContain(PASSWORD);
  });

  it('does not mind capitals or spaces around the email', async () => {
    expect((await login('  Admin@Example.COM ')).status).toBe(200);
  });

  it('gives each login a token of its own', async () => {
    const [first, second] = [await adminToken(), await adminToken()];

    expect(second).not.toBe(first);
  });

  it('answers a wrong password, an unknown email and the demo account alike', async () => {
    await demoToken();

    const answers = [
      await login(EMAIL, 'not the password at all'),
      await login('nobody@example.com', PASSWORD),
      await login('not an email', PASSWORD),
      await login(DEMO_EMAIL, PASSWORD),
    ];

    for (const answer of answers) {
      expect(answer).toEqual({
        status: 401,
        token: null,
        body: { statusCode: 401, code: 'LOGIN_FAILED', message: 'Wrong email or password' },
      });
    }
  });

  // Without a hash to compare, an unknown email would be refused many times faster.
  // Ten logins, each hashing a password: under the whole suite that took over the usual 5
  // seconds.
  it(
    'takes as long for an unknown email as for a wrong password',
    { timeout: 30_000 },
    async () => {
      const timed = async (email: string) => {
        const times: number[] = [];
        for (let attempt = 0; attempt < 5; attempt += 1) {
          const start = performance.now();
          await login(email, 'not the password at all');
          times.push(performance.now() - start);
        }
        return times.sort((a, b) => a - b)[2] as number;
      };

      const known = await timed(EMAIL);
      const unknown = await timed('nobody@example.com');

      expect(unknown).toBeGreaterThan(known / 2);
      expect(unknown).toBeLessThan(known * 2);
    },
  );

  it.each([
    ['nothing', {}],
    ['no password', { email: EMAIL }],
    ['an empty password', { email: EMAIL, password: '' }],
    ['a password too long to hash', { email: EMAIL, password: 'x'.repeat(129) }],
    ['a field of its own', { email: EMAIL, password: PASSWORD, role: 'ADMIN' }],
  ])('refuses %s', async (_case, body) => {
    const { status, body: answer } = await call('POST', '/auth/login', { body });

    expect(status).toBe(400);
    expect(answer?.['code']).toBe('VALIDATION_FAILED');
    expect(JSON.stringify(answer)).not.toContain(PASSWORD);
  });

  it('allows a visitor 5 tries a minute, the right password included', async () => {
    const visitor = '203.0.113.1';
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await login(EMAIL, 'wrong password here', visitor)).status).toBe(401);
    }

    const sixth = await login(EMAIL, PASSWORD, visitor);

    expect(sixth.status).toBe(429);
    expect(sixth.body?.['code']).toBe('TOO_MANY_REQUESTS');
    expect(sixth.token).toBeNull();
    expect((await login(EMAIL, PASSWORD, '203.0.113.2')).status).toBe(200);
  });
});

describe('looking around', () => {
  it('starts a DEMO session with no password, and no email shown', async () => {
    const { status, token, body } = await call('POST', '/auth/demo');

    expect(status).toBe(200);
    expect(body).toEqual({ role: 'DEMO', email: null });
    expect((await me(token)).body).toEqual({ role: 'DEMO', email: null });
  });

  it('keeps one demo account, also when first visitors come at once', async () => {
    const answers = await Promise.all(Array.from({ length: 5 }, () => call('POST', '/auth/demo')));

    expect(answers.map((answer) => answer.status)).toEqual([200, 200, 200, 200, 200]);
    expect(await em().find(StaffUser, { role: 'DEMO' })).toMatchObject([
      { email: DEMO_EMAIL, passwordHash: null },
    ]);
  });

  // The other visitor's account is written but not yet seen, so this one writes it too.
  it('copes when another first visitor makes the demo account at that moment', async () => {
    const other = em();
    await other.begin();
    other.create(StaffUser, { email: DEMO_EMAIL, role: 'DEMO', passwordHash: null });
    await other.flush();

    const pressing = call('POST', '/auth/demo');
    await new Promise((resolve) => setTimeout(resolve, 500));
    await other.commit();

    expect((await pressing).status).toBe(200);
    expect(await em().count(StaffUser, { role: 'DEMO' })).toBe(1);
  });

  it('never opens another account, even one that has the demo email', async () => {
    await em().nativeUpdate(StaffUser, { email: EMAIL }, { email: DEMO_EMAIL });

    const { status, token } = await call('POST', '/auth/demo');

    expect(status).toBe(500);
    expect(token).toBeNull();
    expect(await em().count(StaffSession)).toBe(0);
  });

  it('takes nothing from the browser', async () => {
    const { status } = await call('POST', '/auth/demo', { body: { role: 'ADMIN' } });

    expect(status).toBe(400);
  });

  it('is limited for each visitor', async () => {
    const visitor = '203.0.113.3';
    for (let press = 0; press < 10; press += 1) {
      expect((await call('POST', '/auth/demo', { visitor })).status).toBe(200);
    }

    expect((await call('POST', '/auth/demo', { visitor })).status).toBe(429);
  });
});

describe('ending a session', () => {
  it('logs out that session only', async () => {
    const [gone, kept] = [await adminToken(), await adminToken()];

    expect((await call('POST', '/auth/logout', { token: gone })).status).toBe(200);

    expect((await me(gone)).status).toBe(401);
    expect((await me(kept)).status).toBe(200);
  });

  it('answers a logout without a session the same way', async () => {
    expect((await call('POST', '/auth/logout')).body).toEqual({ loggedOut: true });
    expect((await call('POST', '/auth/logout', { token: 'nonsense' })).status).toBe(200);
  });

  it('refuses an expired session, and the task deletes it', async () => {
    const token = await adminToken();
    await expireSessions();

    expect((await me(token)).body?.['code']).toBe('NOT_LOGGED_IN');
    expect(await deleteExpiredSessions(em(), new Date())).toBe(1);
    expect(await em().count(StaffSession)).toBe(0);
  });

  it('keeps a session that has not ended', async () => {
    await adminToken();

    expect(await deleteExpiredSessions(em(), new Date())).toBe(0);
  });
});

interface Route {
  method: string;
  path: string;
}

/** Every /admin address the application answers, as it is registered. */
function adminRoutes(): Route[] {
  interface Layer {
    route?: { path: string; methods: Record<string, boolean> };
  }
  const { router } = app.getHttpAdapter().getInstance() as { router: { stack: Layer[] } };
  return router.stack.flatMap(({ route }) =>
    route && /^\/admin(\/|$)/i.test(route.path)
      ? Object.keys(route.methods).map((method) => ({
          method: method.toUpperCase(),
          path: route.path.replace(/:\w+/g, '1'),
        }))
      : [],
  );
}

describe('every /admin address', () => {
  // A new address in the dashboard is walked here without being added to this file.
  it('is found by walking the application', () => {
    expect(adminRoutes()).toEqual(
      expect.arrayContaining([
        { method: 'GET', path: '/admin/probe' },
        { method: 'DELETE', path: '/admin/probe/1' },
      ]),
    );
  });

  it('refuses no session, a wrong one and an expired one', async () => {
    const expired = await adminToken();
    await expireSessions();
    const loggedOut = await adminToken();
    await call('POST', '/auth/logout', { token: loggedOut });

    for (const { method, path } of adminRoutes()) {
      for (const token of [null, 'nonsense', 'a'.repeat(43), expired, loggedOut]) {
        const { status, body } = await call(method, path, { token });
        expect([method, path, status, body?.['code']]).toEqual([
          method,
          path,
          401,
          'NOT_LOGGED_IN',
        ]);
      }
    }
  });

  it('lets DEMO read, and refuses it everything else', async () => {
    const token = await demoToken();

    for (const { method, path } of adminRoutes()) {
      const { status, body } = await call(method, path, { token });
      if (method === 'GET') {
        expect([method, path, [401, 403].includes(status)]).toEqual([method, path, false]);
      } else {
        expect([method, path, status, body?.['code']]).toEqual([method, path, 403, 'READ_ONLY']);
      }
    }
  });

  it('lets an admin do everything', async () => {
    const token = await adminToken();

    for (const { method, path } of adminRoutes()) {
      const { status } = await call(method, path, { token });
      expect([method, path, [401, 403].includes(status)]).toEqual([method, path, false]);
    }
  });

  // The router answers these too, so the check must not depend on how they are written.
  it.each(['/ADMIN/probe', '/Admin/Probe/', '/admin/probe/'])(
    'is checked also when written as %s',
    async (path) => {
      expect((await call('GET', path)).status).toBe(401);
      expect((await call('GET', path, { token: await demoToken() })).status).toBe(200);
    },
  );

  // A request may name a whole address, which the router still takes to the same place.
  it('is checked also when the request line names the host', async () => {
    const status = await new Promise((resolve, reject) => {
      const { port } = new URL(origin);
      request({ host: '127.0.0.1', port, path: `${origin}/admin/probe` }, (response) => {
        response.resume();
        resolve(response.statusCode);
      })
        .on('error', reject)
        .end();
    });

    expect(status).toBe(401);
  });

  it('treats HEAD as reading, and only with a session', async () => {
    const head = async (token?: string) =>
      (
        await fetch(`${origin}/admin/probe`, {
          method: 'HEAD',
          headers: token ? { 'x-staff-token': token } : {},
        })
      ).status;

    expect(await head()).toBe(401);
    expect(await head(await demoToken())).toBe(200);
  });

  it('leaves the shop open to everyone', async () => {
    expect((await call('GET', '/health')).status).toBe(200);
    expect((await call('GET', '/tags')).status).toBe(200);
  });
});

describe('making an admin account', () => {
  it.each([
    ['a short password', 'new@example.com', 'elevenchars'],
    ['a password that is too long', 'new@example.com', 'x'.repeat(129)],
    ['something that is not an email', 'new-example.com', PASSWORD],
    ['the demo email', DEMO_EMAIL.toUpperCase(), PASSWORD],
    ['an email that has an account', EMAIL.toUpperCase(), PASSWORD],
  ])('refuses %s, naming neither value', async (_case, email, password) => {
    const refusal = await createAdmin(em(), email, password).then(
      () => null,
      (error: Error) => error,
    );

    expect(refusal?.constructor.name).toBe('AccountError');
    expect(refusal?.message).not.toContain(password);
    expect(refusal?.message.toLowerCase()).not.toContain(email.toLowerCase());
    expect(await em().count(StaffUser)).toBe(1);
  });

  it('takes a password of 12 characters, and stores the email in lower case', async () => {
    await createAdmin(em(), ' New@Example.com ', 'twelve chars');

    expect((await login('new@example.com', 'twelve chars')).status).toBe(200);
  });

  it('is held to by the database: an admin has a hash, the demo account none', async () => {
    const refused = async (email: string, role: 'ADMIN' | 'DEMO', passwordHash: string | null) => {
      const fork = em();
      fork.create(StaffUser, { email, role, passwordHash });
      await expect(fork.flush()).rejects.toThrow('staff_user_password_hash_check');
    };

    await refused('open@example.com', 'ADMIN', null);
    await refused('closed@example.com', 'DEMO', 'scrypt$anything');
  });
});
