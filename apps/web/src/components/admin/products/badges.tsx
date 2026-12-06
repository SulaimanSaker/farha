import type { StockMark } from '../../../api/admin-products';
import type { Dictionary } from '../../../i18n/dictionaries/en';

const BADGE = 'inline-flex min-h-8 items-center rounded-full px-3 text-sm font-bold';

// Words always come with the color, so that color is never the only sign.
export function VisibilityBadge({ visible, text }: { visible: boolean; text: Dictionary }) {
  return (
    <span className={`${BADGE} border-plum border-2 ${visible ? 'bg-mint' : 'bg-white'}`}>
      {visible ? text.productVisibility.shown : text.productVisibility.hidden}
    </span>
  );
}

export function StockMarkBadge({ mark, text }: { mark: StockMark; text: Dictionary }) {
  if (!mark) return null;
  return (
    <span className={`${BADGE} ${mark === 'sold_out' ? 'bg-coral' : 'bg-sunny'}`}>
      {text.stockMarks[mark]}
    </span>
  );
}
