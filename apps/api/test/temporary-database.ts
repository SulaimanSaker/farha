import { MikroORM } from '@mikro-orm/postgresql';
import { randomUUID } from 'node:crypto';
import { readEnv } from '../src/config/env.js';
import { ormOptions } from '../src/database/orm-options.js';

/** Creates an empty database for one test file, so tests never touch development data. */
export async function createTemporaryDatabase() {
  const { databaseUrl } = readEnv(process.env);
  const name = `farha_test_${randomUUID().replaceAll('-', '')}`;
  const url = new URL(databaseUrl);
  url.pathname = `/${name}`;

  // Creating and dropping a database can take many seconds while other test files do the
  // same, so these are not cut off like the application's queries.
  const admin = await MikroORM.init(ormOptions(databaseUrl, { limitQueryTime: false }));
  await admin.em.getConnection().execute(`create database "${name}"`);
  const orm = await MikroORM.init(ormOptions(url.href, { useSnapshot: false }));

  return {
    orm,
    url: url.href,
    drop: async () => {
      await orm.close();
      await admin.em.getConnection().execute(`drop database "${name}" with (force)`);
      await admin.close();
    },
  };
}
