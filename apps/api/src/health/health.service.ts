import { MikroORM } from '@mikro-orm/postgresql';
import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(private readonly orm: MikroORM) {}

  async isDatabaseUp(): Promise<boolean> {
    try {
      await this.orm.em.getConnection().execute('select 1');
      return true;
    } catch (error) {
      // The reason is logged here and kept out of responses.
      this.logger.error(`Database check failed: ${String(error)}`);
      return false;
    }
  }
}
