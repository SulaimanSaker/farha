// Database commands: node dist/database/cli.js <migrate | revert | create | seed | create-admin>
import { MikroORM } from '@mikro-orm/postgresql';
import { createAdminCommand } from '../auth/create-admin-command.js';
import { readEnv } from '../config/env.js';
import { ormOptions } from './orm-options.js';
import { seedCatalog } from './seed/seed-catalog.js';

const commands: Record<string, (orm: MikroORM) => Promise<string>> = {
  migrate: async (orm) => {
    const applied = await orm.migrator.up();
    return `Applied ${applied.length} migration(s).`;
  },
  revert: async (orm) => {
    const reverted = await orm.migrator.down();
    return `Reverted ${reverted.length} migration(s).`;
  },
  create: async (orm) => {
    const { fileName } = await orm.migrator.create();
    if (!fileName) return 'The entities match the migrations. Nothing to create.';
    return `Created ${fileName}. Review it and add it to migrations/index.ts.`;
  },
  seed: async (orm) => {
    await seedCatalog(orm.em.fork());
    return 'Sample catalog written.';
  },
  'create-admin': createAdminCommand,
};

const name = process.argv[2] ?? '';
const command = Object.hasOwn(commands, name) ? commands[name] : undefined;
if (!command) {
  throw new Error(`Unknown command "${name}". Use: ${Object.keys(commands).join(', ')}`);
}

const { databaseUrl } = readEnv(process.env);
const orm = await MikroORM.init(ormOptions(databaseUrl, { limitQueryTime: false }));
try {
  process.stdout.write(`${await command(orm)}\n`);
} finally {
  await orm.close();
}
