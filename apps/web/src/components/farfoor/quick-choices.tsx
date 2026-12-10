import type { Locale } from '../../i18n/config';
import type { Dictionary } from '../../i18n/dictionaries/en';
import { formatPrice } from '../../i18n/format';
import { BUDGETS_AED, type Typed } from '../../farfoor/state';
import { Select } from '../checkout/field';

/** The names of the shop's tags, offered before the first message. */
export interface Choices {
  recipients: string[];
  occasions: string[];
}

function ChoiceSelect({
  name,
  label,
  any,
  options,
  value,
}: {
  name: string;
  label: string;
  any: string;
  options: { value: string; label: string }[];
  value: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={name} className="font-bold">
        {label}
      </label>
      <Select id={name} name={name} defaultValue={value}>
        <option value="">{any}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    </div>
  );
}

/**
 * Who, what occasion and what budget, which become the start of the first message. Each
 * is a name the shopper could have typed, so the server checks only its length.
 */
export function QuickChoices({
  choices,
  typed,
  locale,
  text,
}: {
  choices: Choices;
  typed: Typed;
  locale: Locale;
  text: Dictionary;
}) {
  const named = (names: string[]) => names.map((name) => ({ value: name, label: name }));
  const budgets = BUDGETS_AED.map((aed) => ({
    value: String(aed),
    label: text.farfoorUpTo.replace('{price}', formatPrice(aed * 100, locale)),
  }));

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="font-display mb-2 text-xl font-bold">{text.farfoorChoices}</legend>
      <div className="grid gap-3 sm:grid-cols-3">
        {choices.recipients.length > 0 && (
          <ChoiceSelect
            name="recipient"
            label={text.farfoorWho}
            any={text.farfoorAnyone}
            options={named(choices.recipients)}
            value={typed.recipient}
          />
        )}
        {choices.occasions.length > 0 && (
          <ChoiceSelect
            name="occasion"
            label={text.farfoorOccasion}
            any={text.farfoorAnyOccasion}
            options={named(choices.occasions)}
            value={typed.occasion}
          />
        )}
        <ChoiceSelect
          name="budget"
          label={text.farfoorBudget}
          any={text.farfoorAnyBudget}
          options={budgets}
          value={typed.budget}
        />
      </div>
    </fieldset>
  );
}
