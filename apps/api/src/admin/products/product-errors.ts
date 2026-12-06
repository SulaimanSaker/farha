import { HttpStatus } from '@nestjs/common';
import { apiError } from '../../common/api-error.js';

export const productNotFound = () =>
  apiError(HttpStatus.NOT_FOUND, 'PRODUCT_NOT_FOUND', 'Product not found');
export const variantNotFound = () =>
  apiError(HttpStatus.NOT_FOUND, 'VARIANT_NOT_FOUND', 'Variant not found');

export const nameHasNoLetters = () =>
  apiError(
    HttpStatus.BAD_REQUEST,
    'NAME_HAS_NO_LETTERS',
    'The English name needs a letter or a digit, because the address is made from it',
  );
export const tagNotFound = () =>
  apiError(HttpStatus.BAD_REQUEST, 'TAG_NOT_FOUND', 'One of the tags does not exist');

export const productNameTaken = () =>
  apiError(
    HttpStatus.CONFLICT,
    'PRODUCT_NAME_TAKEN',
    'Another product already has this address. Change the English name a little',
  );
export const skuTaken = () => apiError(HttpStatus.CONFLICT, 'SKU_TAKEN', 'This SKU is taken');
export const productChanged = () =>
  apiError(HttpStatus.CONFLICT, 'PRODUCT_CHANGED', 'The product was changed by someone else');
export const tooManyVariants = () =>
  apiError(HttpStatus.CONFLICT, 'TOO_MANY_VARIANTS', 'A product has at most 12 variants');
export const stockBelowZero = (stock: number) =>
  apiError(HttpStatus.CONFLICT, 'STOCK_BELOW_ZERO', 'There is not that much stock to remove', {
    stock,
  });
export const stockTooHigh = (stock: number) =>
  apiError(HttpStatus.CONFLICT, 'STOCK_TOO_HIGH', 'That would be more stock than is allowed', {
    stock,
  });
