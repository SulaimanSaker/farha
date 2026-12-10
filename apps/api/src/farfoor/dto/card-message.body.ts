import { IsOptional, Matches } from 'class-validator';

// The same as the catalog's, so that nothing else is ever looked up.
const PRODUCT_SLUG = /^[a-z0-9-]{1,255}$/;
const TAG_SLUG = /^[a-z0-9-]{1,50}$/;

/** Only slugs: nothing a visitor types reaches the model. */
export class CardMessageBody {
  @Matches(PRODUCT_SLUG)
  product!: string;

  @IsOptional()
  @Matches(TAG_SLUG)
  recipient?: string | null;

  @IsOptional()
  @Matches(TAG_SLUG)
  occasion?: string | null;
}
