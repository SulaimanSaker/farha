import { inspect } from 'node:util';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { logIn, logOut, lookAround } from './actions';

const request = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  headers: new Headers(),
  set: vi.fn(),
  // Next.js leaves an action by throwing.
  redirect: vi.fn((address: string): never => {
    throw new Error(`redirect:${address}`);
  }),
}));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = request.cookies.get(name);
      return value === undefined ? undefined : { name, value };
    },
    set: request.set,
  }),
  headers: async () => request.headers,
}));
vi.mock('next/navigation', () => ({ redirect: request.redirect }));

const TOKEN = 'b'.repeat(43);
const typed = { email: 'private@example.com', password: 'a private passphrase' };
// What every session cookie must say, also when it is taken away.
const PROTECTED = { httpOnly: true, sameSite: 'strict', path: '/' };

let logged: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  request.cookies.clear();
  request.headers = new Headers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

function apiAnswers(answer: () => Promise<Response>) {
  const fetch = vi.fn<(url: URL, init: RequestInit) => Promise<Response>>(answer);
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

const answers = (status: number, body: unknown, token?: string) =>
  apiAnswers(async () =>
    Response.json(body, { status, headers: token ? { 'x-staff-token': token } : {} }),
  );

function form(fields: Record<string, string> = typed, lang = 'ar') {
  const data = new FormData();
  for (const [name, value] of Object.entries({ ...fields, lang })) data.set(name, value);
  return data;
}

describe('logging in', () => {
  it('sends only the email and password, and keeps the session in a protected cookie', async () => {
    vi.stubEnv('WEB_BEHIND_PROXY', 'true');
    vi.stubEnv('NODE_ENV', 'production');
    request.headers.set('x-forwarded-for', '203.0.113.7');
    const fetch = answers(200, { role: 'ADMIN' }, TOKEN);

    await expect(logIn(null, form({ ...typed, role: 'ADMIN' }))).rejects.toThrow(
      'redirect:/ar/admin',
    );

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url?.href).toBe('http://127.0.0.1:3001/auth/login?lang=ar');
    expect(JSON.parse(String(init?.body))).toEqual(typed);
    expect(init?.headers).toEqual({
      'content-type': 'application/json',
      'x-forwarded-for': '203.0.113.7',
    });
    expect(request.set).toHaveBeenCalledExactlyOnceWith('farha_staff', TOKEN, {
      ...PROTECTED,
      secure: true,
      maxAge: 8 * 60 * 60,
    });
  });

  it.each([
    [401, 'LOGIN_FAILED', 'LOGIN_FAILED'],
    [400, 'VALIDATION_FAILED', 'VALIDATION_FAILED'],
    [429, 'TOO_MANY_REQUESTS', 'TOO_MANY_REQUESTS'],
    [500, 'INTERNAL_ERROR', 'UNAVAILABLE'],
  ])('says why after a %i %s, keeping the email only', async (status, code, error) => {
    answers(status, { code });

    const state = await logIn(null, form());

    expect(state).toEqual({ email: typed.email, error });
    expect(JSON.stringify(state)).not.toContain(typed.password);
    expect(request.set).not.toHaveBeenCalled();
    expect(request.redirect).not.toHaveBeenCalled();
  });

  it('opens nothing when the answer holds no session', async () => {
    answers(200, { role: 'ADMIN' });

    expect(await logIn(null, form())).toEqual({ email: typed.email, error: 'UNAVAILABLE' });
    expect(request.set).not.toHaveBeenCalled();
  });

  it.each([
    ['fails', async () => Response.json({ message: typed.password }, { status: 500 })],
    ['cannot be reached', async () => Promise.reject(new Error('down'))],
  ])('logs neither value when the API %s', async (_case, answer) => {
    apiAnswers(answer);

    await logIn(null, form());

    expect(logged).toHaveBeenCalled();
    const seen = inspect(logged.mock.calls, { depth: 8 });
    expect(seen).not.toContain(typed.email);
    expect(seen).not.toContain(typed.password);
  });
});

describe('looking around', () => {
  it('asks for a demo session, sending nothing typed', async () => {
    const fetch = answers(200, { role: 'DEMO' }, TOKEN);

    await expect(lookAround(null, form(typed, 'en'))).rejects.toThrow('redirect:/en/admin');

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url?.pathname).toBe('/auth/demo');
    expect(init?.body).toBeUndefined();
    expect(request.set).toHaveBeenCalledWith('farha_staff', TOKEN, expect.anything());
  });

  it('says why it could not', async () => {
    answers(429, { code: 'TOO_MANY_REQUESTS' });

    expect(await lookAround(null, form())).toEqual({ email: '', error: 'TOO_MANY_REQUESTS' });
  });
});

describe('logging out', () => {
  const forgotten = ['farha_staff', '', { ...PROTECTED, secure: false, maxAge: 0 }];

  it('ends the session at the API, then forgets the cookie', async () => {
    request.cookies.set('farha_staff', TOKEN);
    const fetch = answers(200, { loggedOut: true });

    await expect(logOut(null, form({}))).rejects.toThrow('redirect:/ar/admin/login');

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url?.pathname).toBe('/auth/logout');
    expect(init?.headers).toEqual({ 'x-staff-token': TOKEN });
    expect(request.set).toHaveBeenCalledExactlyOnceWith(...forgotten);
  });

  it('keeps the cookie, and says so, when the session could not be ended', async () => {
    request.cookies.set('farha_staff', TOKEN);
    answers(500, {});

    expect(await logOut(null, form({}))).toEqual({ failed: true });
    expect(request.set).not.toHaveBeenCalled();
    expect(inspect(logged.mock.calls, { depth: 8 })).not.toContain(TOKEN);
  });

  it('does not send on a cookie the API never issued', async () => {
    request.cookies.set('farha_staff', 'something else');
    const fetch = answers(200, {});

    await expect(logOut(null, form({}))).rejects.toThrow('redirect:');

    expect(fetch).not.toHaveBeenCalled();
    expect(request.set).toHaveBeenCalledExactlyOnceWith(...forgotten);
  });
});
