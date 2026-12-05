import { CleanLine, IsTextAtMost } from '../../common/text.js';
import { MAX_EMAIL_CHARACTERS } from '../order-limits.js';

// Room for an order number typed with spaces.
const MAX_NUMBER_CHARACTERS = 32;

/**
 * Only that both are there is checked. Their shape is not, so that a mistyped value answers
 * the same as one that matches nothing.
 */
export class TrackBody {
  @CleanLine()
  @IsTextAtMost(MAX_NUMBER_CHARACTERS)
  number!: string;

  @CleanLine()
  @IsTextAtMost(MAX_EMAIL_CHARACTERS)
  email!: string;
}
