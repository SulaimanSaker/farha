// Reading for the dashboard, from the server only. Every answer says who asks.
import { STAFF_TOKEN_HEADER } from './auth';
import { apiRequest, readJson } from './request';

/** What the API said: the value, nothing there, or that the session has ended. */
export type Read<Value> =
  { kind: 'ok'; value: Value } | { kind: 'not-found' } | { kind: 'logged-out' };

export async function readAsStaff<Value>(path: string, token: string): Promise<Read<Value>> {
  const response = await apiRequest(path, { headers: { [STAFF_TOKEN_HEADER]: token } });
  if (response.status === 401) return { kind: 'logged-out' };
  if (response.status === 404) return { kind: 'not-found' };
  return { kind: 'ok', value: await readJson<Value>(response) };
}
