import type { ProductSummaryResponse } from '../../catalog/dto/responses.js';

export interface FarfoorResponse {
  /** Plain text: whatever shows it must not treat it as HTML. */
  reply: string;
  gifts: ProductSummaryResponse[];
}
