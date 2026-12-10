import { Migrator } from '@mikro-orm/migrations';
import { defineConfig } from '@mikro-orm/postgresql';
import { fileURLToPath } from 'node:url';
import { StaffSession, StaffUser } from '../auth/entities/index.js';
import { Cart, CartItem } from '../cart/entities/index.js';
import {
  GiftWrap,
  Product,
  ProductImage,
  ProductTag,
  ProductVariant,
  Tag,
} from '../catalog/entities/index.js';
import { FarfoorUsage } from '../farfoor/entities/index.js';
import { Order, OrderItem } from '../orders/entities/index.js';
import { Payment } from '../payments/entities/index.js';
import { migrationsList } from './migrations/index.js';

const CONNECTION_TIMEOUT_MS = 3000;
// Without this, a query on an open connection to a frozen server waits for ever.
const QUERY_TIMEOUT_MS = 5000;

// New migrations are written into the source folder, also when running from dist.
const MIGRATION_SOURCES = fileURLToPath(new URL('../../src/database/migrations', import.meta.url));

/**
 * The one database setup shared by the API, the database commands and the tests.
 * Commands pass `limitQueryTime: false`, so a long migration is not cut off.
 * Tests pass `useSnapshot: false`, so schema checks look at the migrated database.
 */
export function ormOptions(
  databaseUrl: string,
  { limitQueryTime = true, useSnapshot = true } = {},
) {
  return defineConfig({
    clientUrl: databaseUrl,
    entities: [
      Cart,
      CartItem,
      FarfoorUsage,
      GiftWrap,
      Order,
      OrderItem,
      Payment,
      Product,
      ProductImage,
      ProductTag,
      ProductVariant,
      StaffSession,
      StaffUser,
      Tag,
    ],
    extensions: [Migrator],
    migrations: {
      // Listed explicitly, so compiled and test runs load exactly the same migrations.
      migrationsList,
      path: MIGRATION_SOURCES,
      pathTs: MIGRATION_SOURCES,
      emit: 'ts',
      // The snapshot records the schema for generating the next migration. Only creating
      // a migration writes it, and its name does not depend on the database's name.
      snapshot: useSnapshot,
      snapshotName: '.snapshot-farha',
      snapshotOnMigrate: false,
    },
    driverOptions: {
      connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
      ...(limitQueryTime && { query_timeout: QUERY_TIMEOUT_MS }),
    },
  });
}
