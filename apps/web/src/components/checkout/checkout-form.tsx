'use client';

import Link from 'next/link';
import { useActionState, useEffect, useRef } from 'react';
import { submitCheckout } from '../../checkout/actions';
import { type CheckoutField, EMIRATES, HOLD_MINUTES, MAX_LENGTHS } from '../../checkout/state';
import { keepingInput } from '../../cart/submit';
import type { BoxView } from '../../cart/view';
import type { Locale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';
import { formatNumber } from '../../i18n/format';
import { ERROR, MAIN_BUTTON } from '../cart/styles';
import { LinkPending } from '../link-pending';
import { LastOrderLink } from '../order/last-order-link';
import { OrderLine } from '../order/order-line';
import { describe, Field, Select, TextArea, TextInput } from './field';

/** What is being ordered, then who it is from and for. Works without JavaScript. */
export function CheckoutForm({
  locale,
  box,
  lastOrder,
}: {
  locale: Locale;
  box: BoxView;
  lastOrder?: string | null;
}) {
  const text = getDictionary(locale);
  const [state, action, pending] = useActionState(submitCheckout, null);
  const form = useRef<HTMLFormElement>(null);

  // Takes the keyboard to the first field that was refused.
  useEffect(() => {
    if (state?.fields.length) {
      form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }
  }, [state]);

  // After a failed try the form stays, even if the box now shows empty: the order may
  // have been made, and sending the form again gives it.
  if (box.lines.length === 0 && !state) {
    return (
      <div className="py-12 text-center">
        <p className="mb-6 text-lg">{text.emptyBox}</p>
        <Link href={`/${locale}/shop`} className={MAIN_BUTTON}>
          <LinkPending>{text.browseGifts}</LinkPending>
        </Link>
        <LastOrderLink locale={locale} number={lastOrder} />
      </div>
    );
  }

  const said = pending ? null : state;
  const errorOf = (name: CheckoutField) =>
    said?.fields.includes(name) ? text.fieldErrors[name] : undefined;
  const typed = (name: CheckoutField) => state?.values[name] ?? '';
  const hasProblem = box.lines.some((line) => line.problem);
  const refused = said && (said.error ? text.checkoutErrors[said.error] : text.checkFields);
  const toBox = (
    <Link href={`/${locale}/gift-box`} className="inline-flex min-h-11 items-center underline">
      <LinkPending>{text.viewBox}</LinkPending>
    </Link>
  );

  return (
    <div className="flex flex-col gap-8">
      {/* Without JavaScript the page reloads at its top, far from the button. */}
      {refused && (
        <noscript>
          <p className={ERROR}>{refused}</p>
        </noscript>
      )}
      <p className="bg-sunny rounded-2xl px-4 py-3 font-medium">{text.demoNotice}</p>

      {box.lines.length > 0 && (
        <section aria-labelledby="summary" className="rounded-[2rem] bg-white p-5">
          <h2 id="summary" className="font-display text-2xl font-extrabold">
            {text.summaryTitle}
          </h2>
          <ul className="divide-plum/20 divide-y">
            {box.lines.map((line) => (
              <OrderLine
                key={line.id}
                locale={locale}
                line={line}
                problem={line.problem ? text.lineProblems[line.problem] : undefined}
              />
            ))}
          </ul>
          <p className="border-plum border-t-2 pt-3 text-end text-2xl font-bold">
            {text.boxTotalLabel}: <bdi>{box.total}</bdi>
          </p>
          {toBox}
        </section>
      )}

      <form
        ref={form}
        action={action}
        onSubmit={keepingInput((data) => {
          if (!pending) action(data);
        })}
        // Checked by the API, so that every message is in the page's language.
        noValidate
        className="flex flex-col gap-6"
      >
        <input type="hidden" name="lang" value={locale} />
        <input type="hidden" name="expectedTotalFils" value={box.totalFils} />

        <fieldset className="flex flex-col gap-4">
          <legend className="font-display mb-3 text-2xl font-extrabold">{text.senderLegend}</legend>
          <Field name="senderName" label={text.senderNameLabel} error={errorOf('senderName')}>
            <TextInput
              {...describe('senderName', errorOf('senderName'))}
              dir="auto"
              maxLength={MAX_LENGTHS.name}
              defaultValue={typed('senderName')}
            />
          </Field>
          <Field name="senderEmail" label={text.senderEmailLabel} error={errorOf('senderEmail')}>
            <TextInput
              {...describe('senderEmail', errorOf('senderEmail'))}
              type="email"
              dir="ltr"
              maxLength={MAX_LENGTHS.email}
              defaultValue={typed('senderEmail')}
            />
          </Field>
        </fieldset>

        <fieldset className="flex flex-col gap-4">
          <legend className="font-display mb-3 text-2xl font-extrabold">
            {text.recipientLegend}
          </legend>
          <Field
            name="recipientName"
            label={text.recipientNameLabel}
            error={errorOf('recipientName')}
          >
            <TextInput
              {...describe('recipientName', errorOf('recipientName'))}
              dir="auto"
              maxLength={MAX_LENGTHS.name}
              defaultValue={typed('recipientName')}
            />
          </Field>
          <Field name="emirate" label={text.emirateLabel} error={errorOf('emirate')}>
            <Select {...describe('emirate', errorOf('emirate'))} defaultValue={typed('emirate')}>
              <option value="">{text.emirateChoose}</option>
              {EMIRATES.map((emirate) => (
                <option key={emirate} value={emirate}>
                  {text.emirates[emirate]}
                </option>
              ))}
            </Select>
          </Field>
          <Field name="address" label={text.addressLabel} error={errorOf('address')}>
            <TextArea
              {...describe('address', errorOf('address'))}
              dir="auto"
              maxLength={MAX_LENGTHS.address}
              defaultValue={typed('address')}
            />
          </Field>
        </fieldset>

        <p>{text.holdNote.replace('{minutes}', formatNumber(HOLD_MINUTES, locale))}</p>

        {/* One block, so that the empty message area takes no room. */}
        <div>
          <div role="alert">
            {said?.error && (
              <div className={`${ERROR} mb-4`}>
                <p>{text.checkoutErrors[said.error]}</p>
                {/* Said again here: the summary may be far off screen. */}
                {said.error === 'TOTAL_CHANGED' && (
                  <p className="text-xl font-bold">
                    {text.boxTotalLabel}: <bdi>{box.total}</bdi>
                  </p>
                )}
                {said.error === 'CART_NOT_AVAILABLE' && toBox}
              </div>
            )}
            {said && said.fields.length > 0 && (
              <p className={`${ERROR} mb-4`}>{text.checkFields}</p>
            )}
          </div>
          <p role="status" className="sr-only">
            {pending ? text.placingOrder : ''}
          </p>
          {hasProblem && <p className="mb-4">{text.fixBeforeCheckout}</p>}
          <button
            type="submit"
            aria-disabled={pending || undefined}
            className={`${MAIN_BUTTON} w-full`}
          >
            {pending ? text.placingOrder : text.placeOrder}
          </button>
        </div>
      </form>
    </div>
  );
}
