import { IsInt, IsOptional, Matches, Max, Min } from 'class-validator';
import { CleanLine, IsTextAtMost } from '../../common/text.js';
import { MAX_MESSAGE_CHARACTERS, MAX_QUANTITY_PER_LINE } from '../cart-limits.js';

const SKU = /^[A-Za-z0-9_-]{1,255}$/;
const WRAP_SLUG = /^[a-z0-9-]{1,255}$/;

// There is no price here on purpose: a request that sends one is rejected.
export class AddItemBody {
  @Matches(SKU)
  sku!: string;

  @IsInt()
  @Min(1)
  @Max(MAX_QUANTITY_PER_LINE)
  quantity: number = 1;

  /** The slug of a gift wrap. */
  @IsOptional()
  @Matches(WRAP_SLUG)
  wrap?: string | null;

  @IsOptional()
  @CleanLine()
  @IsTextAtMost(MAX_MESSAGE_CHARACTERS)
  message?: string | null;
}
