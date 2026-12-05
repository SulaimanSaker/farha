import { IsEmail, IsIn, IsInt, Max, MaxLength, Min } from 'class-validator';
import { CleanLine, IsTextAtMost } from '../../common/text.js';
import {
  type Emirate,
  EMIRATES,
  MAX_ADDRESS_CHARACTERS,
  MAX_EMAIL_CHARACTERS,
  MAX_NAME_CHARACTERS,
} from '../../orders/order-limits.js';

// The largest number the database column holds.
const MAX_TOTAL_FILS = 2_147_483_647;

// A text that is empty once cleaned becomes null, which is rejected as missing.
export class CheckoutBody {
  @CleanLine()
  @IsTextAtMost(MAX_NAME_CHARACTERS)
  senderName!: string;

  @CleanLine()
  @IsEmail()
  @MaxLength(MAX_EMAIL_CHARACTERS)
  senderEmail!: string;

  @CleanLine()
  @IsTextAtMost(MAX_NAME_CHARACTERS)
  recipientName!: string;

  @IsIn(EMIRATES)
  emirate!: Emirate;

  @CleanLine()
  @IsTextAtMost(MAX_ADDRESS_CHARACTERS)
  address!: string;

  /**
   * The total the shopper was shown. It is only compared: if it differs from the server's
   * total, no order is made.
   */
  @IsInt()
  @Min(0)
  @Max(MAX_TOTAL_FILS)
  expectedTotalFils!: number;
}
