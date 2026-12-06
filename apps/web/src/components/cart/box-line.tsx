import Image from 'next/image';
import Link from 'next/link';
import type { BoxError } from '../../cart/state';
import { keepingInput } from '../../cart/submit';
import type { LineView } from '../../cart/view';
import type { Locale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';
import { LinkPending } from '../link-pending';
import { PicturePlaceholder } from '../shop/picture-placeholder';
import { QuantitySelect } from './quantity-select';
import { ERROR, SECOND_BUTTON } from './styles';

/** One line: what it is, and the forms that change its quantity or remove it. */
export function BoxLine({
  locale,
  line,
  action,
  pending,
  error,
}: {
  locale: Locale;
  line: LineView;
  action: (form: FormData) => void;
  pending: boolean;
  /** Why the last change of this line was refused. */
  error: BoxError | null;
}) {
  const text = getDictionary(locale);
  // Buttons and the list keep their words; screen readers also hear which line they act
  // on. One piece of text, so that it is not read in fragments.
  const which = <span className="sr-only">{`: ${line.identity}`}</span>;
  // There is no choice of wrap here, so the advice is the line's own.
  const refusal =
    error === 'WRAP_NOT_FOUND' ? text.lineProblems.WRAP_NOT_SOLD : error && text.boxErrors[error];

  return (
    <li className="flex flex-col gap-4 rounded-[2rem] bg-white p-4 sm:flex-row sm:p-5">
      {line.image ? (
        <Image
          src={line.image.path}
          alt={line.image.alt}
          width={160}
          height={160}
          unoptimized
          className="size-28 shrink-0 rounded-3xl sm:size-40"
        />
      ) : (
        <PicturePlaceholder name={line.name} className="size-28 shrink-0 rounded-3xl sm:size-40" />
      )}
      <div className="flex min-w-0 grow flex-col gap-2">
        <h2 className="font-display text-2xl font-extrabold">
          {line.href ? (
            <Link href={line.href} className="inline-flex min-h-11 items-center underline">
              <LinkPending>{line.name}</LinkPending>
            </Link>
          ) : (
            line.name
          )}
        </h2>
        {line.variantName && (
          <p>
            {text.variantLabel}: {line.variantName}
          </p>
        )}
        <p>{line.price}</p>
        {line.wrap && <p>{line.wrap}</p>}
        {line.message && (
          <div>
            <p className="font-bold">{text.cardLabel}</p>
            {/* Its own direction, so that it cannot turn the rest of the page around. */}
            <p dir="auto" className="wrap-anywhere">
              {line.message}
            </p>
          </div>
        )}
        {line.problem && <p className={ERROR}>{text.lineProblems[line.problem]}</p>}

        <form
          action={action}
          onSubmit={keepingInput((form) => {
            if (!pending) action(form);
          })}
          className="flex flex-wrap items-center gap-3"
        >
          <input type="hidden" name="lang" value={locale} />
          <input type="hidden" name="id" value={line.id} />
          <QuantitySelect label={text.quantityLabel} hint={which} value={line.quantity} />
          {/* First, so that Enter updates and never removes. */}
          <button
            type="submit"
            name="intent"
            value="update"
            aria-disabled={pending || undefined}
            className={SECOND_BUTTON}
          >
            {text.update}
            {which}
          </button>
          <button
            type="submit"
            name="intent"
            value="remove"
            aria-disabled={pending || undefined}
            className={`${SECOND_BUTTON} ms-auto`}
          >
            {text.remove}
            {which}
          </button>
        </form>
        <div role="alert">{refusal && <p className={ERROR}>{refusal}</p>}</div>

        <p className="text-end text-lg font-bold">
          {text.lineTotalLabel}: <bdi>{line.total}</bdi>
        </p>
      </div>
    </li>
  );
}
