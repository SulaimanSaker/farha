import { Transform, type TransformFnParams } from 'class-transformer';
import { IsInt, IsOptional, Matches, Max, Min, ValidateBy } from 'class-validator';
import { cleanCardMessage, countCharacters } from '../card-message.js';
import { MAX_MESSAGE_CHARACTERS, MAX_QUANTITY_PER_LINE } from '../cart-limits.js';

const SKU = /^[A-Za-z0-9_-]{1,255}$/;
const WRAP_SLUG = /^[a-z0-9-]{1,255}$/;

const toCleanMessage = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? cleanCardMessage(value) : value;

const IsCardMessage = () =>
  ValidateBy({
    name: 'isCardMessage',
    validator: {
      validate: (value) =>
        typeof value === 'string' && countCharacters(value) <= MAX_MESSAGE_CHARACTERS,
      defaultMessage: () => `message must be text of at most ${MAX_MESSAGE_CHARACTERS} characters`,
    },
  });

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
  @Transform(toCleanMessage)
  @IsCardMessage()
  message?: string | null;
}
