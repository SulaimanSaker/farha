import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { TrackForm } from '../../../../components/track/track-form';
import { hasLocale } from '../../../../i18n/config';
import { getDictionary } from '../../../../i18n/dictionaries';
import { formatNumber } from '../../../../i18n/format';
import { TRACKING_DAYS } from '../../../../tracking/state';

export async function generateMetadata({ params }: PageProps<'/[lang]/track'>): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const text = getDictionary(lang);
  return { title: `${text.trackTitle} · ${text.brand}` };
}

export default async function TrackPage({ params }: PageProps<'/[lang]/track'>) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const text = getDictionary(lang);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <h1 className="font-display text-4xl font-extrabold md:text-5xl">{text.trackTitle}</h1>
      <p>{text.trackIntro.replace('{days}', formatNumber(TRACKING_DAYS, lang))}</p>
      <TrackForm locale={lang} />
    </div>
  );
}
