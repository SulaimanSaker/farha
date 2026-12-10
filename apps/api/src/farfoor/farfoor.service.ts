import { EntityManager } from '@mikro-orm/postgresql';
import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { findCart } from '../cart/find-cart.js';
import type { Lang } from '../catalog/dto/lang.query.js';
import { Product, Tag, type TagType } from '../catalog/entities/index.js';
import { localName } from '../catalog/to-response.js';
import { apiError } from '../common/api-error.js';
import { askFarfoor, type Question } from './ask-farfoor.js';
import { writeCardMessage } from './card-message.js';
import { type ChatModel, ChatModelError, type Turn } from './chat-model.js';
import { countMessage } from './count-message.js';
import type { CardMessageBody } from './dto/card-message.body.js';
import type { CardMessageResponse, FarfoorResponse } from './dto/responses.js';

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
    const farfoor = await this.start();
    const question: Question = { turns, lang, safetyId: await this.safetyId(cartToken) };
    const outcome = await this.ask(farfoor, (signal) =>
      askFarfoor(this.em, farfoor.model, question, signal),
    );
    if (outcome.type === 'cannot_help') {
      throw apiError(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'FARFOOR_CANNOT_HELP',
        'Farfoor cannot help with that',
      );
    }
    return { reply: outcome.reply, gifts: outcome.gifts };
  }

  async cardMessage(
    { product, recipient, occasion }: CardMessageBody,
    lang: Lang,
    cartToken?: string,
  ): Promise<CardMessageResponse> {
    if (!this.farfoor) throw unavailable();
    // Checked before counting, so that a wrong request costs the shop nothing.
    const gift = await this.em.findOne(Product, { slug: product, isActive: true });
    if (!gift) throw apiError(HttpStatus.NOT_FOUND, 'PRODUCT_NOT_FOUND', 'Product not found');
    const recipientName = await this.tagName('recipient', recipient, lang);
    const occasionName = await this.tagName('occasion', occasion, lang);

    const farfoor = await this.start();
    const request = {
      gift: {
        name: localName(lang, gift),
        description: lang === 'ar' ? gift.descriptionAr : gift.descriptionEn,
      },
      recipient: recipientName,
      occasion: occasionName,
      lang,
      safetyId: await this.safetyId(cartToken),
    };
    const { message } = await this.ask(farfoor, (signal) =>
      writeCardMessage(farfoor.model, request, signal),
    );
    return { message };
  }

  /** Counts the message, before the model is asked, so that a failed answer counts too. */
  private async start(): Promise<Farfoor> {
    if (!this.farfoor) throw unavailable();
    if (!(await countMessage(this.em, this.farfoor.dailyLimit))) {
      throw apiError(
        HttpStatus.TOO_MANY_REQUESTS,
        'FARFOOR_DAILY_LIMIT',
        'Farfoor has answered all it can today',
      );
    }
    return this.farfoor;
  }

  /** The tag's name in the page's language, or null when none was chosen. */
  private async tagName(
    type: TagType,
    slug: string | null | undefined,
    lang: Lang,
  ): Promise<string | null> {
    if (!slug) return null;
    const tag = await this.em.findOne(Tag, { type, slug });
    if (!tag) {
      throw apiError(HttpStatus.BAD_REQUEST, 'VALIDATION_FAILED', 'Invalid request', {
        errors: [{ field: type, problems: [`${type} is not a known tag`] }],
      });
    }
    return localName(lang, tag);
  }

  /**
   * Only for a box that exists, so that a made-up token cannot pass for another visitor.
   * Hashed for this purpose alone, so that it matches nothing the shop keeps.
   */
  private async safetyId(cartToken: string | undefined): Promise<string | null> {
    if (!cartToken || !(await findCart(this.em, cartToken, { orderedToo: true }))) return null;
    return createHash('sha256').update(`farfoor:${cartToken}`).digest('hex');
  }

  private async ask<T>(
    { timeoutMs }: Farfoor,
    run: (signal: AbortSignal) => Promise<T>,
  ): Promise<T> {
    try {
      return await run(AbortSignal.timeout(timeoutMs));
    } catch (error) {
      if (!(error instanceof ChatModelError)) throw error;
      // The code only: what was asked is never logged.
      this.logger.warn(`No answer from the model: ${error.code}`);
      throw unavailable();
    }
  }
}
