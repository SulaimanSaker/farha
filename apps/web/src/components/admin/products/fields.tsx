import type { AdminVariant } from '../../../api/admin-products';
import type { Tags } from '../../../api/catalog';
import { priceInputValue } from '../../../admin/price';
import {
  MAX_DESCRIPTION_CHARACTERS,
  MAX_NAME_CHARACTERS,
  MAX_SKU_CHARACTERS,
} from '../../../admin/products-limits';
import type { Locale } from '../../../i18n/config';
import { getDictionary } from '../../../i18n/dictionaries';
import { Field, TextArea, TextInput } from '../../checkout/field';

/** The attributes that tie a control to its label and to what was wrong with it. */
function control(prefix: string, name: string, invalid: string[]) {
  const id = `${prefix}-${name}`;
  const wrong = invalid.includes(name);
  return {
    id,
    name,
    required: true,
    'aria-invalid': wrong ? true : undefined,
    'aria-describedby': wrong ? `${id}-error` : undefined,
  };
}

export interface DetailsValues {
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  priceFils: number | null;
  tags: string[];
}

export const NO_DETAILS: DetailsValues = {
  nameEn: '',
  nameAr: '',
  descriptionEn: '',
  descriptionAr: '',
  priceFils: null,
  tags: [],
};

const TAG_TYPES = ['recipient', 'occasion', 'mood'] as const;
const TAG_LEGENDS = {
  recipient: 'recipientLabel',
  occasion: 'occasionLabel',
  mood: 'moodLabel',
} as const;

/** The words and price of a product, and its tags. `prefix` keeps each id unique on a page. */
export function DetailsFields({
  prefix,
  locale,
  tags,
  values,
  invalid,
}: {
  prefix: string;
  locale: Locale;
  tags: Tags;
  values: DetailsValues;
  /** The names of the fields that were not right. */
  invalid: string[];
}) {
  const text = getDictionary(locale);
  const check = (name: string) => (invalid.includes(name) ? text.fieldCheck : undefined);
  const id = (name: string) => `${prefix}-${name}`;

  return (
    <>
      <Field name={id('nameEn')} label={text.productNameEn} error={check('nameEn')}>
        <TextInput
          {...control(prefix, 'nameEn', invalid)}
          dir="ltr"
          maxLength={MAX_NAME_CHARACTERS}
          defaultValue={values.nameEn}
        />
      </Field>
      <Field name={id('nameAr')} label={text.productNameAr} error={check('nameAr')}>
        <TextInput
          {...control(prefix, 'nameAr', invalid)}
          dir="rtl"
          maxLength={MAX_NAME_CHARACTERS}
          defaultValue={values.nameAr}
        />
      </Field>
      <Field
        name={id('descriptionEn')}
        label={text.productDescriptionEn}
        error={check('descriptionEn')}
      >
        <TextArea
          {...control(prefix, 'descriptionEn', invalid)}
          dir="ltr"
          maxLength={MAX_DESCRIPTION_CHARACTERS}
          defaultValue={values.descriptionEn}
        />
      </Field>
      <Field
        name={id('descriptionAr')}
        label={text.productDescriptionAr}
        error={check('descriptionAr')}
      >
        <TextArea
          {...control(prefix, 'descriptionAr', invalid)}
          dir="rtl"
          maxLength={MAX_DESCRIPTION_CHARACTERS}
          defaultValue={values.descriptionAr}
        />
      </Field>
      <Field name={id('price')} label={text.productPrice} error={check('price')}>
        <TextInput
          {...control(prefix, 'price', invalid)}
          dir="ltr"
          inputMode="decimal"
          maxLength={10}
          aria-describedby={`${id('price')}-hint${invalid.includes('price') ? ` ${id('price')}-error` : ''}`}
          defaultValue={values.priceFils === null ? '' : priceInputValue(values.priceFils)}
        />
        <p id={`${id('price')}-hint`} className="text-muted text-sm">
          {text.productPriceHint}
        </p>
      </Field>

      {TAG_TYPES.map((type) => (
        <fieldset key={type} className="flex flex-col gap-1">
          <legend className="font-bold">
            {text.productTagsLegend}: {text[TAG_LEGENDS[type]]}
          </legend>
          <div className="flex flex-wrap gap-x-4">
            {tags[type].map((tag) => (
              <label key={tag.slug} className="inline-flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  name="tags"
                  value={`${type}:${tag.slug}`}
                  defaultChecked={values.tags.includes(`${type}:${tag.slug}`)}
                  className="size-5"
                />
                {tag.name}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </>
  );
}

export interface VariantValues {
  sku: string;
  nameEn: string;
  nameAr: string;
  colorHex: string | null;
}

export const NO_VARIANT: VariantValues = { sku: '', nameEn: '', nameAr: '', colorHex: null };

export function toVariantValues(variant: AdminVariant): VariantValues {
  const { sku, nameEn, nameAr, colorHex } = variant;
  return { sku, nameEn, nameAr, colorHex };
}

/**
 * A variant's names and color, with its SKU and starting stock when it is new. The SKU of
 * a variant that exists is shown, not asked for.
 */
export function VariantFields({
  prefix,
  locale,
  values,
  invalid,
  isNew,
}: {
  prefix: string;
  locale: Locale;
  values: VariantValues;
  invalid: string[];
  isNew: boolean;
}) {
  const text = getDictionary(locale);
  const check = (name: string) => (invalid.includes(name) ? text.fieldCheck : undefined);
  const id = (name: string) => `${prefix}-${name}`;

  return (
    <>
      {isNew && (
        <Field name={id('sku')} label={text.variantSku} error={check('sku')}>
          <TextInput
            {...control(prefix, 'sku', invalid)}
            dir="ltr"
            autoCapitalize="characters"
            maxLength={MAX_SKU_CHARACTERS}
            defaultValue={values.sku}
            aria-describedby={`${id('sku')}-hint${invalid.includes('sku') ? ` ${id('sku')}-error` : ''}`}
          />
          <p id={`${id('sku')}-hint`} className="text-muted text-sm">
            {text.variantSkuHint}
          </p>
        </Field>
      )}
      <Field name={id('variantNameEn')} label={text.variantNameEn} error={check('variantNameEn')}>
        <TextInput
          {...control(prefix, 'variantNameEn', invalid)}
          dir="ltr"
          maxLength={MAX_NAME_CHARACTERS}
          defaultValue={values.nameEn}
        />
      </Field>
      <Field name={id('variantNameAr')} label={text.variantNameAr} error={check('variantNameAr')}>
        <TextInput
          {...control(prefix, 'variantNameAr', invalid)}
          dir="rtl"
          maxLength={MAX_NAME_CHARACTERS}
          defaultValue={values.nameAr}
        />
      </Field>
      <div className="flex flex-wrap items-center gap-x-4">
        <label htmlFor={id('colorHex')} className="font-bold">
          {text.variantColor}
        </label>
        {/* A picker always has a value, so a box says that there is no color. */}
        <input
          id={id('colorHex')}
          type="color"
          name="colorHex"
          defaultValue={values.colorHex ?? '#ffffff'}
          className="border-plum h-11 w-16 rounded-xl border-2 bg-white"
        />
        <label className="inline-flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            name="noColor"
            defaultChecked={values.colorHex === null}
            className="size-5"
          />
          {text.variantNoColor}
        </label>
      </div>
      {isNew && (
        <Field name={id('stock')} label={text.variantStart} error={check('stock')}>
          <TextInput
            {...control(prefix, 'stock', invalid)}
            dir="ltr"
            inputMode="numeric"
            maxLength={6}
          />
        </Field>
      )}
    </>
  );
}
