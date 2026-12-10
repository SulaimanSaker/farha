import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsObject,
  ValidateBy,
  ValidateNested,
} from 'class-validator';
import { CleanLine, countCharacters } from '../../common/text.js';
import { SPEAKERS, type Turn } from '../chat-model.js';
import { MAX_REPLY_CHARACTERS, MAX_SHOPPER_CHARACTERS, MAX_TURNS } from '../farfoor-limits.js';

/** The longest text depends on who is said to have written it. */
const IsTurnText = () =>
  ValidateBy({
    name: 'isTurnText',
    validator: {
      validate: (value, arguments_) => {
        const { from } = (arguments_?.object ?? {}) as { from?: unknown };
        const max = from === 'farfoor' ? MAX_REPLY_CHARACTERS : MAX_SHOPPER_CHARACTERS;
        return typeof value === 'string' && countCharacters(value) <= max;
      },
      defaultMessage: () => 'text is missing or too long',
    },
  });

const EndsWithShopper = () =>
  ValidateBy({
    name: 'endsWithShopper',
    validator: {
      validate: (value) =>
        Array.isArray(value) && (value.at(-1) as { from?: unknown } | null)?.from === 'shopper',
      defaultMessage: () => 'the last turn must be the shopper’s',
    },
  });

export class TurnBody implements Turn {
  @IsIn(SPEAKERS)
  from!: Turn['from'];

  @CleanLine()
  @IsTurnText()
  text!: string;
}

export class MessagesBody {
  /** Oldest first. The page keeps the conversation, so all of it is untrusted. */
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_TURNS)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @EndsWithShopper()
  @Type(() => TurnBody)
  turns!: TurnBody[];
}
