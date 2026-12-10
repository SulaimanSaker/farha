// What bounds one conversation, and so its cost (docs/plans/phase-7-farfoor.md).

export const MAX_TURNS = 6;
export const MAX_SHOPPER_CHARACTERS = 300;
/** Also the longest reply, so that every reply can be sent back as an earlier turn. */
export const MAX_REPLY_CHARACTERS = 600;
export const MAX_GIFTS = 3;
export const MAX_SEARCHES = 2;
export const MAX_SEARCH_RESULTS = 48;
export const DESCRIPTION_CHARACTERS = 120;
/** A card message that would not fit the gift box is asked for once more. */
export const MAX_CARD_MESSAGE_TRIES = 2;
/** All the model gets for one message. The web server waits longer than this. */
export const ANSWER_TIMEOUT_MS = 25_000;

/** For each visitor, counted in memory. */
export const VISITOR_LIMITS = [
  { name: 'minute', ttl: 60_000, limit: 10 },
  { name: 'day', ttl: 24 * 60 * 60_000, limit: 30 },
];
