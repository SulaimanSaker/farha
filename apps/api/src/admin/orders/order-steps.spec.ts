import { describe, expect, it } from 'vitest';
import { ORDER_STATUSES } from '../../orders/order-limits.js';
import { canCancel, nextStatus } from './order-steps.js';

describe('nextStatus', () => {
  it('goes placed, packed, shipped, delivered, for a paid order', () => {
    expect(nextStatus('placed', 'paid')).toBe('packed');
    expect(nextStatus('packed', 'paid')).toBe('shipped');
    expect(nextStatus('shipped', 'paid')).toBe('delivered');
  });

  it('does not pack an unpaid order', () => {
    expect(nextStatus('placed', 'unpaid')).toBeNull();
    expect(nextStatus('placed', 'refunded')).toBeNull();
  });

  it('has nothing after delivered, or for a cancelled order', () => {
    expect(nextStatus('delivered', 'paid')).toBeNull();
    expect(nextStatus('cancelled', 'paid')).toBeNull();
    expect(nextStatus('cancelled', 'refunded')).toBeNull();
  });
});

describe('canCancel', () => {
  it('allows a placed or packed order only', () => {
    expect(ORDER_STATUSES.map((status) => canCancel(status))).toEqual([
      true,
      true,
      false,
      false,
      false,
    ]);
  });
});
