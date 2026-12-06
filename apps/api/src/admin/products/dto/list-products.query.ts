import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { LangQuery } from '../../../catalog/dto/lang.query.js';
import { CleanLine, IsTextAtMost } from '../../../common/text.js';
import { toInteger } from '../../../common/to-integer.js';
import { MAX_SEARCH_CHARACTERS, PRODUCT_FILTERS, type ProductFilter } from '../product-limits.js';

export class ListAdminProductsQuery extends LangQuery {
  @IsOptional()
  @IsIn(PRODUCT_FILTERS)
  status?: ProductFilter;

  /** Names and descriptions in both languages, as the shop searches them. */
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
