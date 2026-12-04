// The ways into the shop from the home page. Each is a plain link to a filtered shop.
import Link from 'next/link';
import type { Tags } from '../../api/catalog';
import type { Locale } from '../../i18n/config';
import type { Dictionary } from '../../i18n/dictionaries/en';
import { parseShopQuery, shopHref, type TagType, toggleTag } from '../../shop/query';
import { LinkPending } from '../link-pending';

const tagHref = (locale: Locale, type: TagType, slug: string) =>
  shopHref(locale, toggleTag(parseShopQuery({}), type, slug));

// Colors repeat in this order. Each pairs with a text color that stays readable on it.
const COLORS = ['bg-coral', 'bg-mint', 'bg-sunny'];
const BOLD_COLORS = ['bg-grape text-white', 'bg-coral', 'bg-mint', 'bg-sunny'];
const colorAt = (colors: string[], index: number) => colors[index % colors.length];

const LIFT = 'transition-transform motion-safe:hover:-translate-y-1';

interface Props {
  locale: Locale;
  tags: Tags;
}

export function RecipientCircles({ locale, tags, label }: Props & { label: string }) {
  return (
    <ul aria-label={label} className="flex flex-wrap justify-center gap-3 md:justify-start">
      {tags.recipient.map((tag, index) => (
        <li key={tag.slug}>
          <Link
            href={tagHref(locale, 'recipient', tag.slug)}
            prefetch={false}
            className={`${colorAt(BOLD_COLORS, index)} ${LIFT} font-display flex size-28 items-center justify-center rounded-full p-2 text-center text-xl leading-tight font-extrabold`}
          >
            <LinkPending>{tag.name}</LinkPending>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function OccasionTiles({ locale, tags }: Props) {
  return (
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
      {tags.occasion.map((tag, index) => (
        <li key={tag.slug}>
          <Link
            href={tagHref(locale, 'occasion', tag.slug)}
            prefetch={false}
            className={`${colorAt(COLORS, index)} ${index % 2 ? 'rounded-full' : 'rounded-3xl'} ${LIFT} font-display flex min-h-24 items-center justify-center px-3 text-center text-xl font-bold`}
          >
            <LinkPending>{tag.name}</LinkPending>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function MoodTiles({ locale, tags, text }: Props & { text: Dictionary }) {
  // Moods come from the database, which may hold one that has no hint here.
  const hints: Partial<Record<string, string>> = text.moodHints;

  return (
    <ul className="grid gap-4 md:grid-cols-3">
      {tags.mood.map((tag, index) => (
        <li key={tag.slug}>
          <Link
            href={tagHref(locale, 'mood', tag.slug)}
            prefetch={false}
            className={`${colorAt(BOLD_COLORS, index)} ${LIFT} flex h-full min-h-48 flex-col justify-end rounded-[2.5rem] p-8`}
          >
            <span className="font-display text-3xl font-extrabold">
              <LinkPending>{tag.name}</LinkPending>
            </span>
            <span>{hints[tag.slug]}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
