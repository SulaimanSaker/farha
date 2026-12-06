// Asking who a staff session belongs to, from the server only.
import { apiRequest, readJson } from './request';

export const STAFF_TOKEN_HEADER = 'x-staff-token';

// A copy of the API's response shape (apps/api/src/auth/dto/responses.ts).
export interface Staff {
  role: 'ADMIN' | 'DEMO';
  email: string | null;
}

/** Null when the session has ended or never was. Throws when the API cannot answer. */
export async function getStaff(token: string): Promise<Staff | null> {
  const response = await apiRequest('/auth/me', { headers: { [STAFF_TOKEN_HEADER]: token } });
  return response.status === 401 ? null : readJson<Staff>(response);
}
