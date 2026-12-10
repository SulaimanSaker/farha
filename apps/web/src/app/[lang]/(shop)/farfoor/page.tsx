// No loading.tsx, for the same reason as the shop: it would hide the page without
// JavaScript.
import type { Metadata } from 'next';
import { notFound, unstable_rethrow } from 'next/navigation';
import { connection } from 'next/server';
import { getTags } from '../../../../api/catalog';
import { Farfoor } from '../../../../components/farfoor';
import { FarfoorChat } from '../../../../components/farfoor/farfoor-chat';
import type { Choices } from '../../../../components/farfoor/quick-choices';
import { hasLocale, type Locale } from '../../../../i18n/config';
import { getDictionary } from '../../../../i18n/dictionaries';

export async function generateMetadata({
  params,
}: PageProps<'/[lang]/farfoor'>): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const text = getDictionary(lang);
  return { title: `${text.farfoorTitle} · ${text.brand}` };
}

const names = (tags: unknown): string[] =>
  Array.isArray(tags)
    ? tags.map((tag: { name?: unknown }) => tag?.name).filter((name) => typeof name === 'string')
    : [];

/** The quick choices, or none when the tags cannot be had: the text field still works. */
async function loadChoices(locale: Locale): Promise<Choices> {
  try {
    const tags = await getTags(locale);
    return { recipients: names(tags.recipient), occasions: names(tags.occasion) };
  } catch (error) {
    unstable_rethrow(error);
    console.error('The quick choices could not load:', error);
    return { recipients: [], occasions: [] };
  }
}

export default async function FarfoorPage({ params }: PageProps<'/[lang]/farfoor'>) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  // Rendered for each visit, so that a build needs no running API.
  await connection();
  const text = getDictionary(lang);
  const choices = await loadChoices(lang);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex items-center gap-4">
        <Farfoor className="size-20 shrink-0" />
        <h1 className="font-display text-4xl font-extrabold md:text-5xl">{text.farfoorTitle}</h1>
      </div>
      <FarfoorChat locale={lang} choices={choices} />
    </div>
  );
}
