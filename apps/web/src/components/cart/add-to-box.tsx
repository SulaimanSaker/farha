'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { addToBox } from '../../cart/actions';
import { MAX_MESSAGE_LENGTH } from '../../cart/state';
import { keepingInput } from '../../cart/submit';
import type { Locale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';
import { formatCount, formatNumber } from '../../i18n/format';
import { LinkPending } from '../link-pending';
import { QuantitySelect } from './quantity-select';
import { ERROR, MAIN_BUTTON } from './styles';

export interface WrapOption {
  slug: string;
  name: string;
  /** Formatted on the server, so that both sides write it the same way. */
  price: string;
}

/** Wrap, card message and quantity of one variant. Works without JavaScript. */
export function AddToBox({
  locale,
  sku,
  inStock,
  wraps,
}: {
  locale: Locale;
  sku: string;
  inStock: boolean;
  /** Null when the wraps could not be loaded. */
  wraps: WrapOption[] | null;
}) {
  const text = getDictionary(locale);
  const [state, action, pending] = useActionState(addToBox, null);
  const [message, setMessage] = useState(state?.values.message ?? '');
  // What was said about another variant does not belong to this one.
  const said = !pending && state?.values.sku === sku ? state : null;
  const error = said?.status === 'error' ? said.error : null;
  const messageError = error === 'MESSAGE_TOO_LONG';
  const choices = wraps && [{ slug: '', name: text.noWrap, price: '' }, ...wraps];

  return (
    <form
      action={action}
      onSubmit={keepingInput((form) => {
        if (!pending) action(form);
      })}
      className="flex flex-col gap-5"
    >
      <input type="hidden" name="lang" value={locale} />
      <input type="hidden" name="sku" value={sku} />

      {choices ? (
        <fieldset>
          <legend className="mb-2 font-bold">{text.wrapLabel}</legend>
          <div className="flex flex-wrap gap-3">
            {choices.map((wrap) => (
              <label
                key={wrap.slug}
                className="border-plum has-checked:border-grape has-checked:ring-grape inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full border-2 bg-white px-4 font-medium has-checked:ring-2"
              >
                <input
                  type="radio"
                  name="wrap"
                  // So that a withdrawn choice is not silently replaced by no wrap.
                  required
                  value={wrap.slug}
                  defaultChecked={(state?.values.wrap ?? '') === wrap.slug}
                  className="accent-grape size-5"
                />
                <span>{wrap.name}</span>
                {wrap.price && <bdi>+{wrap.price}</bdi>}
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <p>{text.wrapsLoadError}</p>
      )}

      <div className="flex flex-col gap-3 rounded-[2rem] bg-white p-5">
        <label htmlFor="card-message" className="font-bold">
          {text.messageLabel}
        </label>
        <textarea
          id="card-message"
          name="message"
          rows={3}
          dir="auto"
          maxLength={MAX_MESSAGE_LENGTH}
          defaultValue={state?.values.message ?? ''}
          onChange={(event) => setMessage(event.target.value)}
          placeholder={text.messagePlaceholder}
          aria-invalid={messageError || undefined}
          aria-describedby="card-message-hint"
          className="border-plum placeholder:text-plum/70 rounded-2xl border-2 p-3"
        />
        <p id="card-message-hint" className={messageError ? ERROR : 'text-sm'}>
          {messageError
            ? text.boxErrors.MESSAGE_TOO_LONG
            : text.messageHint.replace('{max}', formatNumber(MAX_MESSAGE_LENGTH, locale))}
        </p>
        {message.trim() && (
          <figure aria-label={text.previewLabel} className="bg-sunny/40 rounded-2xl p-5">
            <p
              dir="auto"
              className="font-display -rotate-1 text-center text-xl font-bold wrap-anywhere"
            >
              {message}
            </p>
          </figure>
        )}
      </div>

      {/* One block, so that the empty message areas take no room. */}
      <div>
        <div className="flex flex-wrap items-center gap-4">
          <QuantitySelect label={text.quantityLabel} value={state?.values.quantity || 1} />
          <button
            type="submit"
            disabled={!inStock}
            // Not "disabled" while sending: that would drop the keyboard focus.
            aria-disabled={pending || undefined}
            className={`${MAIN_BUTTON} grow disabled:cursor-not-allowed disabled:opacity-60`}
          >
            {!inStock ? text.soldOut : pending ? text.adding : text.addToBox}
          </button>
        </div>

        {/* Always on the page, so that screen readers hear what appears in it. */}
        <div role="status">
          {said?.status === 'added' && (
            <p className="bg-mint mt-4 rounded-2xl px-4 py-3 font-medium">
              {text.added}{' '}
              {text.inBox.replace('{gifts}', formatCount(text.giftCount, said.count, locale))}{' '}
              <Link
                href={`/${locale}/gift-box`}
                className="inline-flex min-h-11 items-center underline"
              >
                <LinkPending>{text.viewBox}</LinkPending>
              </Link>
            </p>
          )}
        </div>
        <div role="alert">
          {error && !messageError && <p className={`${ERROR} mt-4`}>{text.boxErrors[error]}</p>}
        </div>
      </div>
    </form>
  );
}
