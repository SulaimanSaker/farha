import type { ProductSummaryResponse } from '../../catalog/dto/responses.js';

export interface FarfoorResponse {
  /** Plain text: whatever shows it must not treat it as HTML. */
  reply: string;
  gifts: ProductSummaryResponse[];
}

export interface CardMessageResponse {
  /** One line of plain text, as a gift box line keeps it. */
  message: string;
}
