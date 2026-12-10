import { EntityManager } from '@mikro-orm/postgresql';
import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { findCart } from '../cart/find-cart.js';
import type { Lang } from '../catalog/dto/lang.query.js';
import { apiError } from '../common/api-error.js';
import { askFarfoor, type Outcome, type Question } from './ask-farfoor.js';
import { type ChatModel, ChatModelError, type Turn } from './chat-model.js';
import { countMessage } from './count-message.js';
import type { FarfoorResponse } from './dto/responses.js';

/** Where Farfoor's settings are injected. Null when there is no OpenAI key. */
export const FARFOOR = Symbol('farfoor');

export interface Farfoor {
  model: ChatModel;
  /** Messages a day for the whole shop. */
  dailyLimit: number;
  timeoutMs: number;
}

const unavailable = () =>
  apiError(HttpStatus.SERVICE_UNAVAILABLE, 'FARFOOR_UNAVAILABLE', 'Farfoor is not available');

@Injectable()
export class FarfoorService {
  private readonly logger = new Logger('Farfoor');

  constructor(
    private readonly em: EntityManager,
    @Inject(FARFOOR) private readonly farfoor: Farfoor | null,
  ) {}

  async chat(turns: Turn[], lang: Lang, cartToken?: string): Promise<FarfoorResponse> {
    if (!this.farfoor) throw unavailable();
    // Before the model is asked, so that a failed answer counts too: it may have cost.
    if (!(await countMessage(this.em, this.farfoor.dailyLimit))) {
      throw apiError(
        HttpStatus.TOO_MANY_REQUESTS,
        'FARFOOR_DAILY_LIMIT',
        'Farfoor has answered all it can today',
      );
    }
    const safetyId = await this.safetyId(cartToken);
    const outcome = await this.ask(this.farfoor, { turns, lang, safetyId });
    if (outcome.type === 'cannot_help') {
      throw apiError(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'FARFOOR_CANNOT_HELP',
        'Farfoor cannot help with that',
      );
    }
    return { reply: outcome.reply, gifts: outcome.gifts };
  }

  /**
   * Only for a box that exists, so that a made-up token cannot pass for another visitor.
   * Hashed for this purpose alone, so that it matches nothing the shop keeps.
   */
  private async safetyId(cartToken: string | undefined): Promise<string | null> {
    if (!cartToken || !(await findCart(this.em, cartToken, { orderedToo: true }))) return null;
    return createHash('sha256').update(`farfoor:${cartToken}`).digest('hex');
  }

  private async ask({ model, timeoutMs }: Farfoor, question: Question): Promise<Outcome> {
    try {
      return await askFarfoor(this.em, model, question, AbortSignal.timeout(timeoutMs));
    } catch (error) {
      if (!(error instanceof ChatModelError)) throw error;
      // The code only: the conversation is never logged.
      this.logger.warn(`No answer from the model: ${error.code}`);
      throw unavailable();
    }
  }
}
