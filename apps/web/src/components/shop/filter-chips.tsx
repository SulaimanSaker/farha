import Link from 'next/link';
import type { Tags } from '../../api/catalog';
import type { Locale } from '../../i18n/config';
import type { Dictionary } from '../../i18n/dictionaries/en';
import { type ShopQuery, shopHref, type TagType, toggleTag } from '../../shop/query';
import { LinkPending } from '../link-pending';
import { COLLAPSIBLE } from './collapsible';

const GROUP_LABELS = {
  recipient: 'recipientLabel',
  occasion: 'occasionLabel',
  mood: 'moodLabel',
} as const satisfies Record<TagType, keyof Dictionary>;

const CHIP = 'inline-flex min-h-11 items-center rounded-full border-2 px-4 font-medium';

/** Each tag is a link that switches it on or off, so filtering needs no JavaScript. */
export function FilterChips({
  locale,
  query,
  tags,
  text,
}: {
  locale: Locale;
  query: ShopQuery;
  tags: Tags;
  text: Dictionary;
}) {
  return (
    <div className={`${COLLAPSIBLE} flex flex-col gap-3`}>
      {(Object.keys(GROUP_LABELS) as TagType[]).map((type) => (
        <div
          key={type}
          role="group"
          aria-labelledby={`filter-${type}`}
          className="flex flex-wrap items-center gap-2"
        >
          <span id={`filter-${type}`} className="w-full font-bold sm:w-28">
            {text[GROUP_LABELS[type]]}
          </span>
          {tags[type].map((tag) => {
            const selected = query[type].includes(tag.slug);
            return (
              <Link
                key={tag.slug}
                href={shopHref(locale, toggleTag(query, type, tag.slug))}
                scroll={false}
                prefetch={false}
                // Search engines need not walk every combination of filters.
                rel="nofollow"
                aria-current={selected ? 'true' : undefined}
                className={`${CHIP} ${
                  selected ? 'border-grape bg-grape text-white' : 'border-plum hover:bg-sunny'
                }`}
              >
                <LinkPending>
                  {selected && <span aria-hidden="true">✓ </span>}
                  {tag.name}
                </LinkPending>
                {selected && <span className="sr-only">, {text.removeFilter}</span>}
              </Link>
            );
          })}
        </div>
      ))}
    </div>
  );
}
