// Runs the built app the way a visitor reaches it. Needs "pnpm build" first.
import { type ChildProcess, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { createServer as createHttpServer } from 'node:http';
import { createServer, type AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const app = fileURLToPath(new URL('..', import.meta.url));
const next = createRequire(import.meta.url).resolve('next/dist/bin/next');

let server: ChildProcess;
let origin: string;

async function freePort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const { port } = probe.address() as AddressInfo;
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

// Stands in for an API that fails, to show how the pages cope. "pnpm test:e2e" tests
// them with the real one.
// A test can also have it answer as a shop with nothing in it.
let apiState: 'failing' | 'empty' = 'failing';
const brokenApi = createHttpServer((request, response) => {
  const empty = request.url?.startsWith('/tags')
    ? { recipient: [], occasion: [], mood: [] }
    : { items: [], total: 0, page: 1, pageSize: 4 };
  response
    .writeHead(apiState === 'empty' ? 200 : 500, { 'content-type': 'application/json' })
    .end(JSON.stringify(apiState === 'empty' ? empty : {}));
});

beforeAll(async () => {
  await new Promise<void>((resolve) => brokenApi.listen(0, '127.0.0.1', resolve));
  const apiPort = (brokenApi.address() as AddressInfo).port;
  const port = await freePort();
  origin = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, [next, 'start', '-H', '127.0.0.1', '-p', `${port}`], {
    cwd: app,
    env: { ...process.env, API_URL: `http://127.0.0.1:${apiPort}` },
    // Server errors show up in the test output.
    stdio: ['ignore', 'ignore', 'inherit'],
  });

  const deadline = Date.now() + 30_000;
  const ready = () =>
    fetch(`${origin}/en`, { signal: AbortSignal.timeout(5000) }).catch(() => undefined);
  while (!(await ready())) {
    if (server.exitCode !== null) throw new Error('The web app stopped. Was it built?');
    if (Date.now() > deadline) throw new Error('The web app did not start in time');
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
}, 40_000);

afterAll(() => {
  server.kill();
  brokenApi.close();
});

const get = (path: string, headers: Record<string, string> = {}) =>
  fetch(`${origin}${path}`, { headers, redirect: 'manual' });

describe('built web app', () => {
  it.each([
    ['en', 'ltr', 'Who are you'],
    ['ar', 'rtl', 'لمن'],
  ])('serves /%s reading %s', async (lang, dir, heading) => {
    const response = await get(`/${lang}`);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toMatch(new RegExp(`<html lang="${lang}" dir="${dir}"`));
    expect(html).toContain(heading);
  });

  it.each([
    ['ar-AE,ar;q=0.9', '/ar'],
    ['en-US', '/en'],
  ])('sends a "%s" visitor from / to %s', async (language, location) => {
    const response = await get('/', { 'accept-language': language });

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toMatch(new RegExp(`${location}$`));
  });

  it('links to the same page in the other language', async () => {
    expect(await (await get('/en')).text()).toContain('href="/ar"');
    expect(await (await get('/ar')).text()).toContain('href="/en"');
  });

  // The visible 404 page is drawn by JavaScript. These check the status and that the
  // translation is sent, not what a browser without JavaScript would show.
  it.each([
    ['/en/nothing-here', 'Page not found'],
    ['/ar/nothing-here', 'الصفحة غير موجودة'],
  ])('answers %s with a translated 404', async (path, title) => {
    const response = await get(path);

    expect(response.status).toBe(404);
    // The tab title as the server sends it, not only the words somewhere in the page.
    expect(await response.text()).toMatch(new RegExp(`<title>${title} · [^<]+</title>`));
  });

  it('gives unknown file-like addresses a translated 404 too', async () => {
    const response = await fetch(`${origin}/old-page.html`, {
      headers: { 'accept-language': 'ar' },
    });

    expect(response.url).toBe(`${origin}/ar/old-page.html`);
    expect(response.status).toBe(404);
  });

  it.each([
    ['en', 'We couldn&#x27;t load the gifts.', 'Try again'],
    ['ar', 'تعذّر تحميل الهدايا.', 'حاول مرة أخرى'],
  ])('says in /%s that the shop could not load, and offers a retry', async (lang, error, retry) => {
    const response = await get(`/${lang}/shop?recipient=mom`);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain(error);
    expect(html).toContain(retry);
    // The retry keeps what the visitor had chosen.
    expect(html).toContain(`href="/${lang}/shop?recipient=mom"`);
  });

  it.each([
    ['en', 'We couldn&#x27;t load this gift.'],
    ['ar', 'تعذّر تحميل هذه الهدية.'],
  ])('says in /%s that a product could not load', async (lang, error) => {
    const response = await get(`/${lang}/products/cozy-candle-set?variant=COZY-CANDLE-SET-MNT`);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain(error);
    // The retry keeps the chosen variant.
    expect(html).toContain(`href="/${lang}/products/cozy-candle-set?variant=COZY-CANDLE-SET-MNT"`);
  });

  it('tidies the address a form without JavaScript produces', async () => {
    const response = await get('/en/shop?q=mug&min=&max=&sort=newest');

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('/en/shop?q=mug');
  });

  it('keeps the home page useful when the API fails', async () => {
    const html = await (await get('/en')).text();

    expect(html).toContain('Who are you');
    expect(html).toContain('Browse the gifts');
    expect(html).toContain('We couldn&#x27;t load the gifts.');
  });

  it('says the shelves are empty, with no empty sections', async () => {
    apiState = 'empty';
    try {
      const html = await (await get('/en')).text();
      const visible = html.replace(/<script[\s\S]*?<\/script>/g, '');

      expect(visible).toContain('Our shelves are empty for now.');
      expect(visible).not.toMatch(/What are we celebrating|Newest gifts|Shop by mood/);
    } finally {
      apiState = 'failing';
    }
  });

  it('serves the icon that its pages ask for', async () => {
    const html = await (await get('/en')).text();
    const href = /<link rel="icon" href="([^"]+)"/.exec(html)?.[1];

    const response = await get(href ?? '/no-icon-link');

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('image/svg+xml');
  });

  it('serves product illustrations without redirecting them', async () => {
    const response = await get('/images/products/cozy-candle-set-ber.svg');

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('image/svg+xml');
  });
});
