// Who is looking at a dashboard page. Server only. The API refuses on its own what a
// visitor may not do: these checks only choose which page to show.
import { redirect } from 'next/navigation';
import { getStaff, type Staff } from '../api/auth';
import type { Locale } from '../i18n/config';
import { readStaffToken } from './token';

/** Null when nobody is logged in. 'unknown' when the API could not say. */
export async function currentStaff(): Promise<Staff | null | 'unknown'> {
  const token = await readStaffToken();
  if (!token) return null;
  try {
    return await getStaff(token);
  } catch (error) {
    console.error('The API could not be asked who is logged in:', error);
    return 'unknown';
  }
}

/**
 * Call it in every dashboard page, not in a layout: a layout is not run again when the
 * visitor moves between its pages. Leaves for the login page without a session, and gives
 * null when the API could not say.
 */
export async function requireStaff(locale: Locale): Promise<Staff | null> {
  const staff = await currentStaff();
  if (staff === null) redirect(`/${locale}/admin/login`);
  return staff === 'unknown' ? null : staff;
}
