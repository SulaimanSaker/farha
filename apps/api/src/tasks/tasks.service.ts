// Work the API does by itself, every minute. Each task is safe to run twice at once, so
// a second copy of the API would not be a problem.
import { type EntityManager, MikroORM } from '@mikro-orm/postgresql';
import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { deleteExpiredCarts } from '../cart/delete-expired-carts.js';
import { describeError } from '../common/describe-error.js';
import { erasePersonalData } from '../orders/erase-personal-data.js';
import { releaseExpiredHolds } from '../orders/release-expired-holds.js';

export const TASK_INTERVAL_MS = 60_000;

const TASKS: Record<string, (em: EntityManager, now: Date) => Promise<number>> = {
  'release expired holds': releaseExpiredHolds,
  'erase old personal data': erasePersonalData,
  'delete expired gift boxes': deleteExpiredCarts,
};

@Injectable()
export class TasksService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(TasksService.name);
  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(private readonly orm: MikroORM) {}

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => void this.run(), TASK_INTERVAL_MS);
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  /** Runs every task once. A failing task is logged and does not stop the others. */
  async run(now = new Date()): Promise<void> {
    // A slow run is not joined by the next one.
    if (this.running) return;
    this.running = true;
    try {
      for (const [name, task] of Object.entries(TASKS)) {
        try {
          const done = await task(this.orm.em.fork(), now);
          if (done > 0) this.logger.log(`${name}: ${done}`);
        } catch (error) {
          this.logger.error(`Could not ${name}: ${describeError(error)}`);
        }
      }
    } finally {
      this.running = false;
    }
  }
}
