import { MikroOrmModule } from '@mikro-orm/nestjs';
import { PostgreSqlDriver } from '@mikro-orm/postgresql';
import { type DynamicModule, Module } from '@nestjs/common';

const CONNECTION_TIMEOUT_MS = 3000;
// Without this, a query on an open connection to a frozen server waits for ever.
const QUERY_TIMEOUT_MS = 5000;

@Module({})
export class DatabaseModule {
  static register(databaseUrl: string): DynamicModule {
    return {
      module: DatabaseModule,
      imports: [
        MikroOrmModule.forRoot({
          driver: PostgreSqlDriver,
          clientUrl: databaseUrl,
          // Entities arrive with the catalog tables in step 1C.
          entities: [],
          discovery: { warnWhenNoEntities: false },
          driverOptions: {
            connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
            query_timeout: QUERY_TIMEOUT_MS,
          },
        }),
      ],
    };
  }
}
