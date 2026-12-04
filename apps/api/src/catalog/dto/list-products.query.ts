import { Transform, type TransformFnParams } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { LangQuery } from './lang.query.js';

export const SORTS = ['newest', 'price_asc', 'price_desc'] as const;
export type Sort = (typeof SORTS)[number];

const TAG_SLUG = /^[a-z0-9-]{1,50}$/;
const MAX_VALUES = 20;
// AED 1,000,000, well inside the database's integer range.
const MAX_PRICE_FILS = 100_000_000;

// A parameter given once arrives as a string, and repeated as a list.
const toList = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? [value] : value;

// Only plain digits become numbers, so that "", "1e3" or "0x10" are rejected.
const toInteger = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;

export class ListProductsQuery extends LangQuery {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  q?: string;

  @IsOptional()
  @Transform(toList)
  @IsArray()
  @ArrayMaxSize(MAX_VALUES)
  @Matches(TAG_SLUG, { each: true })
  recipient?: string[];

  @IsOptional()
  @Transform(toList)
  @IsArray()
  @ArrayMaxSize(MAX_VALUES)
  @Matches(TAG_SLUG, { each: true })
  occasion?: string[];

  @IsOptional()
  @Transform(toList)
  @IsArray()
  @ArrayMaxSize(MAX_VALUES)
  @Matches(TAG_SLUG, { each: true })
  mood?: string[];

  @IsOptional()
  @Transform(toInteger)
  @IsInt()
  @Min(0)
  @Max(MAX_PRICE_FILS)
  minPrice?: number;

  @IsOptional()
  @Transform(toInteger)
  @IsInt()
  @Min(0)
  @Max(MAX_PRICE_FILS)
  maxPrice?: number;

  @IsIn(SORTS)
  sort: Sort = 'newest';

  @Transform(toInteger)
  @IsInt()
  @Min(1)
  @Max(10_000)
  page: number = 1;

  @Transform(toInteger)
  @IsInt()
  @Min(1)
  @Max(48)
  pageSize: number = 12;
}
