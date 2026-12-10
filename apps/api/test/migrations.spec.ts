import { readdirSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { migrationsList } from '../src/database/migrations/index.js';
import { createTemporaryDatabase } from './temporary-database.js';

let database: Awaited<ReturnType<typeof createTemporaryDatabase>>;

beforeAll(async () => {
  database = await createTemporaryDatabase();
});

afterAll(async () => {
  await database.drop();
});

async function tables(): Promise<string[]> {
  const rows = await database.orm.em.getConnection().execute<{ table_name: string }[]>(
    `select table_name from information_schema.tables
     where table_schema = 'public' and table_name <> 'mikro_orm_migrations'
     order by table_name`,
  );
  return rows.map((row) => row.table_name);
}

describe('migrations', () => {
  it('lists every migration file', () => {
    const files = readdirSync(new URL('../src/database/migrations', import.meta.url))
      .filter((file) => /^Migration\d+\.ts$/.test(file))
      .map((file) => file.replace('.ts', ''));

    expect(migrationsList.map((migration) => migration.name)).toEqual(files.sort());
  });

  it('apply to an empty database, match the entities, and can be reverted', async () => {
    await database.orm.migrator.up();

    expect(await tables()).toEqual([
      'cart',
      'cart_item',
      'farfoor_usage',
      'gift_wrap',
      'order',
      'order_item',
      'payment',
      'product',
      'product_image',
      'product_tags',
      'product_variant',
      'staff_session',
      'staff_user',
      'tag',
    ]);
    // True would mean an entity changed without a migration being added.
    expect(await database.orm.migrator.checkSchema()).toBe(false);

    // The newest one on its own, so that an earlier one cannot clean up after it.
    await database.orm.migrator.down();
    await database.orm.migrator.up();
    expect(await database.orm.migrator.checkSchema()).toBe(false);

    await database.orm.migrator.down({ to: 0 });
    expect(await tables()).toEqual([]);
  });
});
