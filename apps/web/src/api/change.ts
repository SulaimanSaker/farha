// Changes sent to the API from the server: gift box changes and checkout.
import type { Locale } from '../i18n/config';
import { apiRequest } from './request';

export const TOKEN_HEADER = 'x-cart-token';

export interface ApiChange {
  method: 'POST' | 'PATCH' | 'DELETE';
  path: string;
  locale: Locale;
  token: string | null;
  /** The visitor's address, for the API's rate limit. Null when it is not known. */
  visitor: string | null;
  body?: object;
  /** Longer than usual for a request the API cannot answer quickly. */
  timeoutMs?: number;
}

export type ChangeResult<Body> =
  | { ok: true; body: Body; newToken: string | null }
  /** `code` is the API's, or UNAVAILABLE when it did not give one. */
  | { ok: false; code: string; fields: string[] };

const unavailable = { ok: false, code: 'UNAVAILABLE', fields: [] as string[] } as const;

/** Never throws, so that a form can always say what happened and keep its input. */
export async function sendChange<Body>(change: ApiChange): Promise<ChangeResult<Body>> {
  const { method, path, locale, token, visitor, body, timeoutMs } = change;
  try {
    const response = await apiRequest(`${path}?lang=${locale}`, {
      method,
      headers: {
        ...(token && { [TOKEN_HEADER]: token }),
        ...(visitor && { 'x-forwarded-for': visitor }),
        ...(body && { 'content-type': 'application/json' }),
      },
      body: body && JSON.stringify(body),
      timeoutMs,
    });
    const answer: unknown = await response.json();
    if (response.ok) {
      return { ok: true, body: answer as Body, newToken: response.headers.get(TOKEN_HEADER) };
    }
    const { code, errors } = answer as { code?: string; errors?: { field: string }[] };
    if (response.status >= 500 || !code) {
      // Never the request: it holds card messages, names and addresses.
      console.error(`The API answered ${response.status} to ${method} ${path}`);
      return unavailable;
    }
    return { ok: false, code, fields: errors?.map((error) => error.field) ?? [] };
  } catch (error) {
    console.error(`The API could not be asked to ${method} ${path}:`, error);
    return unavailable;
  }
}
