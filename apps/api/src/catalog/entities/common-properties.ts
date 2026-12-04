import { p } from '@mikro-orm/core';

/** Columns every table has. Timestamps are stored with a time zone, in UTC. */
export function commonProperties() {
  return {
    id: p.integer().primary(),
    createdAt: p.datetime().onCreate(() => new Date()),
    updatedAt: p
      .datetime()
      .onCreate(() => new Date())
      .onUpdate(() => new Date()),
  };
}
