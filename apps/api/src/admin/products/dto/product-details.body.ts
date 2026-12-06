import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsDefined,
  IsInt,
  IsISO8601,
  IsString,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { TAG_TYPES } from '../../../catalog/entities/index.js';
import { CleanLine, IsTextAtMost } from '../../../common/text.js';
import {
  MAX_DESCRIPTION_CHARACTERS,
  MAX_NAME_CHARACTERS,
  MAX_PRICE_FILS,
  MAX_TAGS,
} from '../product-limits.js';
import { NewVariantBody } from './variant.body.js';

const TAG_KEY = new RegExp(`^(?:${TAG_TYPES.join('|')}):[a-z0-9-]{1,50}$`);

/** What a person writes about a product. Everything is needed each time. */
export class ProductDetailsBody {
  @CleanLine()
  @IsString()
  @IsTextAtMost(MAX_NAME_CHARACTERS)
  nameEn!: string;

  @CleanLine()
  @IsString()
  @IsTextAtMost(MAX_NAME_CHARACTERS)
  nameAr!: string;

  @CleanLine()
  @IsString()
  @IsTextAtMost(MAX_DESCRIPTION_CHARACTERS)
  descriptionEn!: string;

  @CleanLine()
  @IsString()
  @IsTextAtMost(MAX_DESCRIPTION_CHARACTERS)
  descriptionAr!: string;

  @IsInt()
  @Min(1)
  @Max(MAX_PRICE_FILS)
  priceFils!: number;

  /** Each as `type:slug`, for example `occasion:eid`. */
  @IsArray()
  @ArrayMaxSize(MAX_TAGS)
  @ArrayUnique()
  @Matches(TAG_KEY, { each: true })
  tags!: string[];
}

export class CreateProductBody extends ProductDetailsBody {
  /** A product needs at least one variant, because stock lives on variants. */
  @IsDefined()
  @ValidateNested()
  @Type(() => NewVariantBody)
  variant!: NewVariantBody;
}

export class ChangeProductBody extends ProductDetailsBody {
  /** The `updatedAt` of the product the person was looking at. */
  @IsISO8601({ strict: true, strictSeparator: true })
  basedOn!: string;
}
