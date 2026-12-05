// What the tracking form sends back.
import type { TrackedOrder } from '../api/orders';
import type { Dictionary } from '../i18n/dictionaries/en';

/** As long as the API keeps the email of an order. */
export const TRACKING_DAYS = 30;

export const TRACK_FIELDS = [
  'number',
  'email',
] as const satisfies (keyof Dictionary['trackFieldErrors'])[];

export type TrackField = (typeof TRACK_FIELDS)[number];
export type TrackError = keyof Dictionary['trackErrors'];

export type TrackState = null | {
  /** What was typed, so that a form without JavaScript can show it again. */
  values: Record<TrackField, string>;
  /** The fields that were refused. */
  fields: TrackField[];
  error: TrackError | null;
  order: TrackedOrder | null;
};
