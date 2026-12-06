import { IsNotEmpty } from 'class-validator';
import { CleanLine, IsTextAtMost } from '../../common/text.js';
import { MAX_PASSWORD_CHARACTERS, MAX_STAFF_EMAIL_CHARACTERS } from '../auth-limits.js';

/**
 * Only that both are there is checked. Whether the email has an account, or could be one,
 * is not said: every mistake answers the same.
 */
export class LoginBody {
  @CleanLine()
  @IsTextAtMost(MAX_STAFF_EMAIL_CHARACTERS)
  email!: string;

  // Not cleaned: a password is compared as it was typed.
  @IsNotEmpty()
  @IsTextAtMost(MAX_PASSWORD_CHARACTERS)
  password!: string;
}
