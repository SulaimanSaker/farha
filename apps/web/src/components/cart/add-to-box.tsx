'use client';

import Link from 'next/link';
import { useActionState, useRef, useState } from 'react';
import { sendGiftForm } from '../../cart/gift-form';
import { MAX_MESSAGE_LENGTH } from '../../cart/state';
import { keepingInput } from '../../cart/submit';
import type { Locale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';
import { formatCount, formatNumber } from '../../i18n/format';
import { CardMessageHelper, type CardTags } from '../farfoor/card-message-helper';
import { LinkPending } from '../link-pending';
import { QuantitySelect } from './quantity-select';
import { ERROR, MAIN_BUTTON } from './styles';

export interface WrapOption {
  slug: string;
  name: string;
  /** Formatted on the server, so that both sides write it the same way. */
  price: string;
}

/**
 * Wrap, card message and quantity of one variant, and Farfoor to write the message. Works
 * without JavaScript.
 */
export function AddToBox({
  locale,
  product,
  sku,
  inStock,
  wraps,
  cardTags,
}: {
  locale: Locale;
  product: string;
  sku: string;
  inStock: boolean;
  /** Null when the wraps could not be loaded. */
  wraps: WrapOption[] | null;
  cardTags: CardTags;
}) {
  const text = getDictionary(locale);
  const [sent, action, sending] = useActionState(sendGiftForm, null);
  // Which button is waiting: adding the gift, or Farfoor writing.
  const [asked, setAsked] = useState<'add' | 'write'>('add');
  const pending = sending && asked === 'add';
  const writing = sending && asked === 'write';
  const state = sent?.add ?? null;
  const card = sent?.card ?? null;
  // What the form held when Farfoor was asked, for a page loaded with the answer, as
  // without JavaScript. Later answers do not reset fields the shopper may have changed.
  const [cardOnLoad] = useState(card);
  const values = state?.values ?? cardOnLoad?.values;
  const [message, setMessage] = useState(values?.message ?? '');
  const [usedFor, setUsedFor] = useState<string | null>(null);
  const messageBox = useRef<HTMLTextAreaElement>(null);
  // What was said about another variant does not belong to this one.
  const said = !pending && state?.values.sku === sku ? state : null;
  const error = said?.status === 'error' ? said.error : null;
  const messageError = error === 'MESSAGE_TOO_LONG';
  const choices = wraps && [{ slug: '', name: text.noWrap, price: '' }, ...wraps];

  return (
    <form
      action={action}
      onSubmit={keepingInput((form) => {
        if (sending) return;
        setAsked(form.get('intent') === 'write' ? 'write' : 'add');
        action(form);
      })}
      className="flex flex-col gap-5"
    >
      {/*
        The button that Enter in a field presses is the form's first: adding the gift, not
        Farfoor's, which comes before the gift's own button.
      */}
      <button type="submit" hidden disabled={!inStock} />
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
                  defaultChecked={(values?.wrap ?? '') === wrap.slug}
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
          ref={messageBox}
          id="card-message"
          name="message"
          rows={3}
          dir="auto"
          // Counted by the browser in UTF-16 units, so room for a message used as it is.
          maxLength={Math.max(MAX_MESSAGE_LENGTH, usedFor?.length ?? 0)}
          defaultValue={values?.message ?? ''}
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
        <CardMessageHelper
          product={product}
          tags={cardTags}
          state={card}
          writing={writing}
          busy={sending}
          usedNow={usedFor !== null && usedFor === card?.suggestion}
          onUse={(suggestion) => {
            if (messageBox.current) messageBox.current.value = suggestion;
            setMessage(suggestion);
            setUsedFor(suggestion);
            messageBox.current?.focus();
          }}
          text={text}
        />
      </div>

      {/* One block, so that the empty message areas take no room. */}
      <div>
        <div className="flex flex-wrap items-center gap-4">
          <QuantitySelect label={text.quantityLabel} value={values?.quantity || 1} />
          <button
            type="submit"
            disabled={!inStock}
            // Not "disabled" while sending: that would drop the keyboard focus.
            // While Farfoor writes too: a press then would do nothing.
            aria-disabled={sending || undefined}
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
