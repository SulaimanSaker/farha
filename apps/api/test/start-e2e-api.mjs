// Starts the built API on a database of its own, made and seeded for each run of the
// browser tests, so that they never change the development data. Payments go to a
// stand-in for Stripe. Needs "pnpm build".
// Started by apps/web/playwright.config.ts.
import { MikroORM } from '@mikro-orm/postgresql';
import { Buffer } from 'node:buffer';
import process from 'node:process';
import { createAdmin } from '../dist/auth/create-admin.js';
import { readEnv } from '../dist/config/env.js';
import { createApp } from '../dist/create-app.js';
import { ormOptions } from '../dist/database/orm-options.js';
import { seedCatalog } from '../dist/database/seed/seed-catalog.js';
import { e2eChatModel } from './e2e-chat-model.mjs';
import { startStripeStandIn } from './e2e-stripe.mjs';

const url = new URL(process.env.DATABASE_URL ?? '');
// Always a name of its own: this database is dropped, so it must not be another one.
const name = `${url.pathname.slice(1)}_e2e`;
// PostgreSQL cuts longer names short, which could turn this one into another's.
if (Buffer.byteLength(name) > 63) throw new Error('The database name is too long');
// Never drop anything on a server elsewhere.
if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) {
  throw new Error('The browser tests only use a database on this computer');
}

const admin = await MikroORM.init(ormOptions(url.href));
await admin.em.getConnection().execute(`drop database if exists "${name}" with (force)`);
await admin.em.getConnection().execute(`create database "${name}"`);
await admin.close();

url.pathname = `/${name}`;
const orm = await MikroORM.init(ormOptions(url.href, { limitQueryTime: false }));
await orm.migrator.up();
await seedCatalog(orm.em.fork());
// The browser tests log in with these (apps/web/e2e/admin.spec.ts). The database they
// open exists only on this computer, only while the tests run.
await createAdmin(
  orm.em.fork(),
  'an.administrator.with.a.long.address@example.com',
  'browser-tests-only-password',
);
await orm.close();

process.env.DATABASE_URL = url.href;
// The browser tests never call Stripe, whatever keys .env holds: these are made up, and
// the stand-in takes the place of everything that would use them.
process.env.STRIPE_SECRET_KEY = 'sk_test_standin';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_browser_tests';
// Nor OpenAI, whatever key .env holds: this key is made up too, and the stand-in answers
// in its place.
process.env.OPENAI_API_KEY = 'sk-standin';
const env = readEnv(process.env);
const app = await createApp(
  env,
  {},
  {
    gateway: await startStripeStandIn(3104),
    chatModel: e2eChatModel,
  },
);
await app.listen(env.port, env.host);
