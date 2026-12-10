import type { CardState } from '../../farfoor/state';
import type { Dictionary } from '../../i18n/dictionaries/en';
import { ERROR } from '../cart/styles';
import { Select } from '../checkout/field';

const ASK_BUTTON =
  'aria-disabled:cursor-wait aria-disabled:opacity-60 bg-coral inline-flex min-h-11 cursor-pointer items-center justify-center self-start rounded-full px-5 font-bold';
const USE_BUTTON =
  'bg-grape inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full px-5 font-bold text-white';

export interface CardTag {
  slug: string;
  name: string;
}

/** The gift's own recipient and occasion tags, offered to Farfoor. */
export interface CardTags {
  recipients: CardTag[];
  occasions: CardTag[];
}

function TagSelect({
  name,
  label,
  any,
  tags,
  value,
}: {
  name: string;
  label: string;
  any: string;
  tags: CardTag[];
  value: string;
}) {
  return (
    <div className="flex grow flex-col gap-1">
      <label htmlFor={`card-${name}`} className="font-bold">
        {label}
      </label>
      <Select id={`card-${name}`} name={name} defaultValue={value}>
        <option value="">{any}</option>
        {tags.map((tag) => (
          <option key={tag.slug} value={tag.slug}>
            {tag.name}
          </option>
        ))}
      </Select>
    </div>
  );
}

/**
 * "Ask Farfoor to write it", inside the gift's own form: its buttons send the same form,
 * with an intent that the form's action reads. A suggestion goes into the card only when "Use it" is
 * pressed, so nothing typed is replaced without asking.
 */
export function CardMessageHelper({
  product,
  tags,
  state,
  writing,
  busy,
  usedNow,
  onUse,
  text,
}: {
  product: string;
  tags: CardTags;
  state: CardState;
  writing: boolean;
  /** True while the form is being sent for any button: a press then does nothing. */
  busy: boolean;
  /** Whether the suggestion shown was just put in the card. */
  usedNow: boolean;
  /** Puts the suggestion in the card without a request, when JavaScript runs. */
  onUse: (suggestion: string) => void;
  text: Dictionary;
}) {
  const said = writing ? null : state;
  const suggestion = said?.suggestion ?? null;
  const used = usedNow || Boolean(said?.used);

  return (
    <div className="border-cream flex flex-col gap-3 border-t-2 pt-4">
      <input type="hidden" name="product" value={product} />
      {(tags.recipients.length > 0 || tags.occasions.length > 0) && (
        <div className="flex flex-wrap gap-3">
          {tags.recipients.length > 0 && (
            <TagSelect
              name="recipient"
              label={text.farfoorWho}
              any={text.farfoorAnyone}
              tags={tags.recipients}
              value={state?.recipient ?? ''}
            />
          )}
          {tags.occasions.length > 0 && (
            <TagSelect
              name="occasion"
              label={text.farfoorOccasion}
              any={text.farfoorAnyOccasion}
              tags={tags.occasions}
              value={state?.occasion ?? ''}
            />
          )}
        </div>
      )}
      <button
        type="submit"
        name="intent"
        value="write"
        // The gift's own checks are for adding it, not for asking Farfoor.
        formNoValidate
        aria-disabled={busy || undefined}
        className={ASK_BUTTON}
      >
        {writing ? text.cardWriting : suggestion ? text.cardAskAgain : text.cardAsk}
      </button>
      {suggestion && (
        <figure className="bg-sunny/40 flex flex-col gap-3 rounded-2xl p-4">
          <figcaption className="font-bold">{text.cardSuggestion}</figcaption>
          {/* Plain text, as the model wrote it: never read as HTML. */}
          <p dir="auto" className="text-lg">
            {suggestion}
          </p>
          <input type="hidden" name="suggestion" value={suggestion} />
          <button
            type="submit"
            // Without JavaScript only: with it, the page fills the card itself.
            name="intent"
            value="use"
            formNoValidate
            onClick={(event) => {
              event.preventDefault();
              onUse(suggestion);
            }}
            className={`${USE_BUTTON} self-start`}
          >
            {text.cardUse}
          </button>
        </figure>
      )}
      {/* Always on the page, so that screen readers hear what appears in them. */}
      <p role="status" className={used ? 'bg-mint rounded-2xl px-4 py-3 font-medium' : 'sr-only'}>
        {writing
          ? text.cardWriting
          : used
            ? text.cardUsed
            : suggestion
              ? `${text.cardSuggestion}: ${suggestion}`
              : ''}
      </p>
      <div role="alert">
        {said?.error && <p className={ERROR}>{text.cardErrors[said.error]}</p>}
      </div>
      <p className="text-sm">{text.cardNotice}</p>
    </div>
  );
}
