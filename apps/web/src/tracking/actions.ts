'use server';

// The tracking form posts here. It is a public endpoint, so the fields are treated as
// anything at all; the API checks them. What is typed is never logged or put in an address.
import { sendChange } from '../api/change';
import { isOrderNumber, type TrackedOrder } from '../api/orders';
import { currentVisitor, formField, formLocale } from '../cart/form-request';
import { DEFAULT_LOCALE } from '../i18n/config';
import { getDictionary } from '../i18n/dictionaries';
import { TRACK_FIELDS, type TrackError, type TrackState } from './state';

const isTrackError = (code: string): code is TrackError =>
  Object.hasOwn(getDictionary(DEFAULT_LOCALE).trackErrors, code);

export async function findOrder(_previous: TrackState, form: FormData): Promise<TrackState> {
  const values = { number: formField(form, 'number'), email: formField(form, 'email') };
  const result = await sendChange<TrackedOrder>({
    method: 'POST',
    path: '/orders/track',
    locale: formLocale(form),
    // Tracking is by what is typed, not by the browser's box.
    token: null,
    visitor: await currentVisitor(),
    body: values,
  });

  if (result.ok && isOrderNumber(result.body.number ?? '')) {
    return { values, fields: [], error: null, order: result.body };
  }
  const code = result.ok ? 'UNAVAILABLE' : result.code;
  const fields = result.ok ? [] : TRACK_FIELDS.filter((name) => result.fields.includes(name));
  const error = fields.length > 0 ? null : isTrackError(code) ? code : 'UNAVAILABLE';
  return { values, fields, error, order: null };
}
