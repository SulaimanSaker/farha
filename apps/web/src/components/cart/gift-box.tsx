'use client';

import Link from 'next/link';
import { useActionState, useEffect, useRef } from 'react';
import { changeBox } from '../../cart/actions';
import type { BoxView } from '../../cart/view';
import type { Locale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';
import { formatCount } from '../../i18n/format';
import { LinkPending } from '../link-pending';
import { LastOrderLink } from '../order/last-order-link';
import { BoxLine } from './box-line';
import { ERROR, MAIN_BUTTON } from './styles';

/**
 * The whole box, with one state for every line: what is said about a change stays on the
 * page after its line is gone.
 */
export function GiftBox({
  locale,
  box,
  lastOrder,
}: {
  locale: Locale;
  box: BoxView;
  /** The number of the order the box became, once it is empty for that reason. */
  lastOrder?: string | null;
}) {
  const text = getDictionary(locale);
  const [state, action, pending] = useActionState(changeBox, null);
  const heading = useRef<HTMLHeadingElement>(null);

  // The button that had the focus left with its line, removed now or already before.
  useEffect(() => {
    const gone =
      state?.status === 'removed' ||
      (state?.status === 'error' && state.error === 'CART_ITEM_NOT_FOUND');
    if (gone) heading.current?.focus();
  }, [state]);

  const said = pending ? null : state;
  const done = said && said.status !== 'error' ? said : null;
  const failed = said?.status === 'error' ? said : null;
  const lineIsShown = box.lines.some((line) => line.id === failed?.lineId);

  return (
    <div className="flex flex-col gap-6">
      {/* One block, so that the empty message areas take no room. */}
      <div>
        <h1
          ref={heading}
          tabIndex={-1}
          className="font-display text-4xl font-extrabold md:text-5xl"
        >
          {text.giftBox}
        </h1>
        <div role="status">
          {pending && <p>{text.working}</p>}
          {done && (
            <p className="bg-mint mt-4 rounded-2xl px-4 py-3 font-medium">
              {done.status === 'removed' ? text.removed : text.updated}{' '}
              {text.inBox.replace('{gifts}', formatCount(text.giftCount, done.count, locale))}
            </p>
          )}
        </div>
        {/* For a line that is no longer there to say it itself. */}
        <div role="alert">
          {failed && !lineIsShown && (
            <p className={`${ERROR} mt-4`}>{text.boxErrors[failed.error]}</p>
          )}
        </div>
      </div>

      {box.lines.length > 0 ? (
        <>
          <ul className="flex flex-col gap-4">
            {box.lines.map((line) => (
              <BoxLine
                key={line.id}
                locale={locale}
                line={line}
                action={action}
                pending={pending}
                error={failed?.lineId === line.id ? failed.error : null}
              />
            ))}
          </ul>
          <p className="text-end text-3xl font-bold">
            {text.boxTotalLabel}: <bdi>{box.total}</bdi>
          </p>
          {box.lines.some((line) => line.problem) ? (
            <p className="text-end">{text.fixBeforeCheckout}</p>
          ) : (
            <p className="text-end">
              <Link href={`/${locale}/checkout`} className={MAIN_BUTTON}>
                <LinkPending>{text.goToCheckout}</LinkPending>
              </Link>
            </p>
          )}
        </>
      ) : (
        <div className="py-12 text-center">
          <p className="mb-6 text-lg">{text.emptyBox}</p>
          <Link href={`/${locale}/shop`} className={MAIN_BUTTON}>
            <LinkPending>{text.browseGifts}</LinkPending>
          </Link>
          <LastOrderLink locale={locale} number={lastOrder} />
        </div>
      )}
    </div>
  );
}
