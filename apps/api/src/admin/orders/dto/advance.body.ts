import { IsIn } from 'class-validator';
import { ORDER_STATUSES, type OrderStatus } from '../../../orders/order-limits.js';

export class AdvanceBody {
  /** The status the page showed, so that a second press of the button moves nothing. */
  @IsIn(ORDER_STATUSES)
  from!: OrderStatus;
}
