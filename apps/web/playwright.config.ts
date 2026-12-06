// Browser tests of the built web app and API together. Needs "pnpm build" and a running
// database ("pnpm db:up"). The API gets a database of its own, seeded for each run.
import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

// Their own ports, so that running development servers are left alone.
const API = 'http://127.0.0.1:3101';
const WEB = 'http://127.0.0.1:3100';
// A second web app beside an API that answers nonsense, to show the error page.
const BROKEN_API = 'http://127.0.0.1:3103';
const BROKEN_WEB = 'http://127.0.0.1:3102';

// The Chrome already installed, so that no browser has to be downloaded.
const channel = 'chrome';

const LATE_TESTS = /admin-(products|overview)\.spec\.ts$/;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  // More browsers beside the servers slow each other down: measured slower with 6 than 2.
  workers: 2,
  forbidOnly: Boolean(process.env['CI']),
  reporter: 'list',
  // A first visit to a page also downloads its scripts, which is slow on a busy runner.
  expect: { timeout: 10_000 },
  use: { baseURL: WEB, trace: 'retain-on-failure' },
  projects: [
    {
      name: 'desktop',
      testIgnore: LATE_TESTS,
      use: { ...devices['Desktop Chrome'], channel },
    },
    // Behavior is the same on a phone, so only tests tagged @phone run there: those about
    // screen size or touch, and one main journey a page.
    {
      name: 'phone',
      grep: /@phone/,
      testIgnore: LATE_TESTS,
      use: { ...devices['Pixel 7'], channel },
    },
    // These run when every other test is done. The product tests show new gifts in the shop,
    // which the shop tests count. The overview tests compare the sales with what they were a
    // moment ago, which another test would change by cancelling an order at the same time.
    {
      name: 'late-desktop',
      testMatch: LATE_TESTS,
      dependencies: ['desktop', 'phone'],
      use: { ...devices['Desktop Chrome'], channel },
    },
    {
      name: 'late-phone',
      testMatch: LATE_TESTS,
      grep: /@phone/,
      dependencies: ['desktop', 'phone'],
      use: { ...devices['Pixel 7'], channel },
    },
  ],
  webServer: [
    {
      command: 'node ../api/test/start-e2e-api.mjs',
      url: `${API}/health`,
      // WEB_URL: where the stand-in for Stripe sends the shopper back.
      env: { PORT: '3101', API_HOST: '127.0.0.1', WEB_URL: WEB },
    },
    {
      command: 'node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3100',
      url: `${WEB}/en`,
      // As behind our proxy, so that a test can be a visitor of its own to the rate limits.
      env: { API_URL: API, WEB_BEHIND_PROXY: 'true' },
    },
    { command: 'node e2e/broken-api.mjs 3103', url: BROKEN_API },
    {
      command: 'node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3102',
      // The pages themselves fail on purpose, so readiness is asked of a file.
      url: `${BROKEN_WEB}/images/icon.svg`,
      env: { API_URL: BROKEN_API },
    },
  ],
});
