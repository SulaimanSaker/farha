import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { LangQuery } from '../../../catalog/dto/lang.query.js';
import { CleanLine, IsTextAtMost } from '../../../common/text.js';
import { toInteger } from '../../../common/to-integer.js';
import { ORDER_STATUSES } from '../../../orders/order-limits.js';

/** `attention`: the orders that need a person. */
export const ORDER_FILTERS = [...ORDER_STATUSES, 'attention'] as const;
export type OrderFilter = (typeof ORDER_FILTERS)[number];

// Room for an order number typed with spaces.
const MAX_SEARCH_CHARACTERS = 32;

export class ListOrdersQuery extends LangQuery {
  @IsOptional()
  @IsIn(ORDER_FILTERS)
  status?: OrderFilter;

  /** Part of an order number. Nothing else is searched, so that no hidden value can be guessed. */
  @IsOptional()
  @CleanLine()
  @IsTextAtMost(MAX_SEARCH_CHARACTERS)
  search?: string | null;

  @Transform(toInteger)
  @IsInt()
  @Min(1)
  @Max(10_000)
  page: number = 1;
}
