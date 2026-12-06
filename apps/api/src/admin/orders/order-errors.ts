import { HttpStatus } from '@nestjs/common';
import { apiError } from '../../common/api-error.js';

export const orderNotFound = () =>
  apiError(HttpStatus.NOT_FOUND, 'ORDER_NOT_FOUND', 'Order not found');

/** The order is not as the request saw it, or has been changed by someone else. */
export const orderChanged = () =>
  apiError(HttpStatus.CONFLICT, 'ORDER_CHANGED', 'This order has changed. Please look at it again');

export const orderNotPaid = () =>
  apiError(HttpStatus.CONFLICT, 'ORDER_NOT_PAID', 'An order that is not paid cannot be packed');

export const cannotAdvance = () =>
  apiError(HttpStatus.CONFLICT, 'ORDER_CANNOT_ADVANCE', 'This order has no next step');

export const cannotCancel = () =>
  apiError(HttpStatus.CONFLICT, 'ORDER_CANNOT_CANCEL', 'A shipped order cannot be cancelled');

export const paymentUnavailable = () =>
  apiError(
    HttpStatus.SERVICE_UNAVAILABLE,
    'PAYMENT_UNAVAILABLE',
    'Payment is not available just now',
  );
