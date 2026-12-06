import { Transform, type TransformFnParams } from 'class-transformer';
import { IsInt, IsString, Length, Matches, Max, Min, NotEquals, ValidateIf } from 'class-validator';
import { CleanLine, IsTextAtMost } from '../../../common/text.js';
import {
  COLOR_PATTERN,
  MAX_NAME_CHARACTERS,
  MAX_SKU_CHARACTERS,
  MAX_STOCK,
  MIN_SKU_CHARACTERS,
  SKU_PATTERN,
} from '../product-limits.js';

// A color picker gives lower case, a typed one may not.
const lowerCase = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.toLowerCase() : value;
const capitals = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

class VariantLook {
  @CleanLine()
  @IsString()
  @IsTextAtMost(MAX_NAME_CHARACTERS)
  nameEn!: string;

  @CleanLine()
  @IsString()
  @IsTextAtMost(MAX_NAME_CHARACTERS)
  nameAr!: string;

  /** `#rrggbb`, or null for a variant with no color. It must be sent either way. */
  @Transform(lowerCase)
  @ValidateIf((body: VariantLook) => body.colorHex !== null)
  @IsString()
  @Matches(COLOR_PATTERN)
  colorHex!: string | null;
}

export class NewVariantBody extends VariantLook {
  @Transform(capitals)
  @IsString()
  @Length(MIN_SKU_CHARACTERS, MAX_SKU_CHARACTERS)
  @Matches(SKU_PATTERN)
  sku!: string;

  @IsInt()
  @Min(0)
  @Max(MAX_STOCK)
  stock!: number;
}

/** The SKU is in the address and never changes. Stock has its own request. */
export class ChangeVariantBody extends VariantLook {}

export class ChangeStockBody {
  /** Added to the stock there is now. Negative removes. Never a new total. */
  @IsInt()
  @NotEquals(0)
  @Min(-MAX_STOCK)
  @Max(MAX_STOCK)
  change!: number;
}
