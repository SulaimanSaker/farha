// Asking the API for a dashboard page's data. Server only.
import { redirect } from 'next/navigation';
import type { Read } from '../api/admin-orders';
import type { Locale } from '../i18n/config';
import { readStaffToken } from './token';

/**
 * The API's answer, or null when it could not be asked. Leaves for the login page when
 * there is no session, also when it ended while the page was being made.
 */
export async function loadForStaff<Value>(
  locale: Locale,
  ask: (token: string) => Promise<Read<Value>>,
): Promise<Read<Value> | null> {
  const token = await readStaffToken();
  if (!token) redirect(`/${locale}/admin/login`);
  let answer: Read<Value>;
  try {
    answer = await ask(token);
  } catch (error) {
    console.error('The API could not be asked for the dashboard:', error);
    return null;
  }
  if (answer.kind === 'logged-out') redirect(`/${locale}/admin/login`);
  return answer;
}
