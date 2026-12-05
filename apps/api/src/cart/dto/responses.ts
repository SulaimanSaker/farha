// What the cart API sends. Text is in the requested language and money is in fils.
import type { ImageResponse } from '../../catalog/dto/responses.js';
import type { LineProblem } from '../cart-rules.js';

export interface CartLineResponse {
  /** Names this line in PATCH and DELETE. Useless without the box's token. */
  id: number;
  slug: string;
  sku: string;
  name: string;
  /** Null when the gift comes in one variant only. */
  variantName: string | null;
  image: ImageResponse | null;
  /** The price of one gift, without its wrap. */
  priceFils: number;
  wrap: { slug: string; name: string; priceFils: number } | null;
  message: string | null;
  quantity: number;
  totalFils: number;
  /** Why this line could not be ordered as it is, if it could not. */
  problem: LineProblem | null;
}

export interface CartResponse {
  items: CartLineResponse[];
  /** The number of gifts, counting quantities. */
  count: number;
  totalFils: number;
}
