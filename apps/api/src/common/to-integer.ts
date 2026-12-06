import type { TransformFnParams } from 'class-transformer';

/** Only plain digits become numbers, so that "", "1e3" or "0x10" are rejected. */
export const toInteger = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
