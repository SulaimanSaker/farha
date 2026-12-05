// How the web server reaches the API. The browser never talks to it.

const TIMEOUT_MS = 5000;
// Where "pnpm dev:api" listens. Deployments set API_URL.
const DEFAULT_API_URL = 'http://127.0.0.1:3001';

export async function apiRequest(
  path: string,
  { timeoutMs = TIMEOUT_MS, ...init }: RequestInit & { timeoutMs?: number } = {},
): Promise<Response> {
  const url = new URL(path, process.env['API_URL'] || DEFAULT_API_URL);
  // Not cached, because stock and gift boxes change.
  return fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(timeoutMs) });
}

export async function readJson<Body>(response: Response): Promise<Body> {
  if (!response.ok) {
    throw new Error(`The API answered ${response.status} to ${new URL(response.url).pathname}`);
  }
  return (await response.json()) as Body;
}
