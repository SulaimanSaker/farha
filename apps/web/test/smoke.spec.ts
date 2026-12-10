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
let apiState: 'failing' | 'empty' | 'box' | 'no-wraps' = 'failing';
const asked: string[] = [];
const brokenApi = createHttpServer((request, response) => {
  asked.push(request.url ?? '');
  const send = (status: number, body: object) =>
    response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
  // A box of three gifts, or a product whose wraps cannot be loaded.
  if (apiState === 'box') return send(200, { items: [], count: 3, totalFils: 0 });
  if (apiState === 'no-wraps' && request.url?.startsWith('/products/')) {
    const variant = { sku: 'MUG', name: 'Standard', colorHex: null, inStock: true };
    return send(200, {
      slug: 'mug',
      name: 'Mug',
      description: 'A mug.',
      priceFils: 100,
      variants: [variant],
      images: [],
      tags: [],
    });
  }
  const empty = request.url?.startsWith('/tags')
    ? { recipient: [], occasion: [], mood: [] }
    : { items: [], total: 0, page: 1, pageSize: 4 };
  return send(apiState === 'empty' ? 200 : 500, apiState === 'empty' ? empty : {});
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

const withBox = { cookie: `farha_box=${'a'.repeat(43)}` };

/** The words of the header's link to the gift box. */
const boxLinkText = (html: string, lang: string) =>
  new RegExp(`<a [^>]*href="/${lang}/gift-box"[^>]*>(.*?)</a>`, 's')
    .exec(/<header[\s\S]*?<\/header>/.exec(html)?.[0] ?? '')?.[1]
    ?.replace(/<svg[\s\S]*?<\/svg>|<!--.*?-->|<[^>]+>/g, '')
    .trim();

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

  it.each([
    ['en', 'We couldn&#x27;t load your gift box.', 'Try again'],
    ['ar', 'تعذّر تحميل صندوق هداياك.', 'حاول مرة أخرى'],
  ])('says in /%s that the gift box could not load, with no count', async (lang, error, retry) => {
    const response = await get(`/${lang}/gift-box`, withBox);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain(error);
    // Inside the error itself: the header links to the same address.
    const alert = /<div role="alert"[^>]*>(?:(?!<\/div>).)*<\/div>/s.exec(html)?.[0];
    expect(alert).toContain(retry);
    expect(alert).toContain(`href="/${lang}/gift-box"`);
    // The header still leads to the box, with its name and no number.
    expect(boxLinkText(html, lang)).toBe(lang === 'en' ? 'Gift box' : 'صندوق الهدايا');
  });

  it.each([
    ['en', 'checkout', 'We couldn&#x27;t load your gift box.'],
    ['ar', 'checkout', 'تعذّر تحميل صندوق هداياك.'],
    ['en', 'orders/FR-0123456789', 'We couldn&#x27;t load your order.'],
    ['ar', 'orders/FR-0123456789', 'تعذّر تحميل طلبك.'],
  ])('says in /%s/%s what could not load, with a retry', async (lang, path, error) => {
    const response = await get(`/${lang}/${path}`, withBox);
    const html = await response.text();

    expect(response.status).toBe(200);
    const alert = /<div role="alert"[^>]*>(?:(?!<\/div>).)*<\/div>/s.exec(html)?.[0];
    expect(alert).toContain(error);
    expect(alert).toContain(`href="/${lang}/${path}"`);
  });

  it('answers 404 for an order to a visitor with no box, without asking the API', async () => {
    asked.length = 0;

    const response = await get('/en/orders/FR-0123456789');

    expect(response.status).toBe(404);
    expect(asked.filter((path) => path.startsWith('/orders'))).toEqual([]);
  });

  it('counts the gifts in the header when the box can be loaded', async () => {
    apiState = 'box';
    try {
      const html = await (await get('/en/gift-box', withBox)).text();

      expect(boxLinkText(html, 'en')).toContain('3');
    } finally {
      apiState = 'failing';
    }
  });

  it('still offers to add a gift when the wraps cannot be loaded', async () => {
    apiState = 'no-wraps';
    try {
      const html = await (await get('/en/products/mug')).text();

      expect(html).toContain('Wrapping choices could not load.');
      expect(html).toContain('Add to gift box');
    } finally {
      apiState = 'failing';
    }
  });

  it('shows a new visitor an empty box without asking the API', async () => {
    asked.length = 0;

    const html = await (await get('/en/gift-box')).text();

    expect(html).toContain('Your gift box is empty.');
    expect(asked.filter((path) => path.startsWith('/cart'))).toEqual([]);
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

  it('keeps Farfoor’s page usable when the quick choices cannot be loaded', async () => {
    const response = await get('/en/farfoor');
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain('<title>Ask Farfoor · Farha</title>');
    expect(html).toContain('name="message"');
    expect(html).toContain('name="budget"');
    expect(html).not.toContain('name="recipient"');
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

  it.each([['en'], ['ar']])(
    'sends a visitor to /%s/admin to log in, without asking the API',
    async (lang) => {
      asked.length = 0;

      const response = await get(`/${lang}/admin`);

      expect(response.status).toBe(307);
      expect(response.headers.get('location')).toBe(`/${lang}/admin/login`);
      expect(asked.filter((path) => path.startsWith('/auth'))).toEqual([]);
    },
  );

  it.each([['/en/admin'], ['/ar/admin/login']])(
    'never has %s cached or listed by a search engine',
    async (path) => {
      // With a session the API cannot answer for, so that the page itself is sent.
      const response = await get(path, { cookie: `farha_staff=${'a'.repeat(43)}` });
      const html = await response.text();

      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toContain('no-store');
      expect(html).toMatch(/<meta name="robots" content="noindex, nofollow"/);
    },
  );

  it.each([
    ['en', 'We couldn&#x27;t load the dashboard.'],
    ['ar', 'تعذّر تحميل لوحة التحكم.'],
  ])(
    'says in /%s that the dashboard could not load, and shows nothing of it',
    async (lang, error) => {
      const html = await (
        await get(`/${lang}/admin`, { cookie: `farha_staff=${'a'.repeat(43)}` })
      ).text();

      expect(html).toContain(error);
      expect(html).toContain(`href="/${lang}/admin"`);
      expect(html).not.toContain('<nav');
    },
  );

  it.each([
    ['/en/admin/orders', '/en/admin/login'],
    ['/ar/admin/orders?status=attention&page=2', '/ar/admin/login'],
    ['/en/admin/orders/FR-0123456789', '/en/admin/login'],
  ])('sends a visitor to %s to log in, without asking the API', async (path, login) => {
    asked.length = 0;

    const response = await get(path);

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(login);
    expect(asked).toEqual([]);
  });

  it.each([['/en/admin/orders'], ['/ar/admin/orders/FR-0123456789']])(
    'never has %s cached or listed by a search engine',
    async (path) => {
      const response = await get(path, { cookie: `farha_staff=${'a'.repeat(43)}` });
      const html = await response.text();

      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toContain('no-store');
      expect(html).toMatch(/<meta name="robots" content="noindex, nofollow"/);
      // The API cannot answer for the session, so no order is shown.
      expect(html).not.toContain('Mark as');
    },
  );

  it.each([
    ['/en/admin/products', '/en/admin/login'],
    ['/ar/admin/products?status=hidden&page=2', '/ar/admin/login'],
    ['/en/admin/products/new', '/en/admin/login'],
    ['/ar/admin/products/hand-painted-mug', '/ar/admin/login'],
  ])('sends a visitor to %s to log in, without asking the API', async (path, login) => {
    asked.length = 0;

    const response = await get(path);

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(login);
    expect(asked).toEqual([]);
  });

  it.each([
    ['/en/admin/products'],
    ['/ar/admin/products/new'],
    ['/en/admin/products/hand-painted-mug'],
  ])('never has %s cached or listed by a search engine', async (path) => {
    const response = await get(path, { cookie: `farha_staff=${'a'.repeat(43)}` });
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(html).toMatch(/<meta name="robots" content="noindex, nofollow"/);
    // The API cannot answer for the session, so no form is shown.
    expect(html).not.toContain('<form');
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
