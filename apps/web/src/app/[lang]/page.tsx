import { notFound } from 'next/navigation';
import { Farfoor } from '../../components/farfoor';
import { hasLocale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';

/** Placeholder home page until the shop arrives in phase 2. */
export default async function HomePage({ params }: PageProps<'/[lang]'>) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const text = getDictionary(lang);

  return (
    <section className="flex flex-col items-center gap-12 md:flex-row">
      <div className="flex-1 text-center md:text-start">
        <h1 className="font-display text-5xl leading-tight font-extrabold md:text-7xl">
          {text.heroTitle} <span className="text-grape">{text.heroTitleAccent}</span>
        </h1>
        <p className="mt-5 text-lg leading-relaxed">{text.heroText}</p>
        <p className="bg-mint mt-8 inline-block rounded-full px-6 py-3 font-bold">
          {text.comingSoon}
        </p>
      </div>

      <div className="bg-sunny flex w-full flex-1 flex-col items-center gap-6 rounded-[3rem] p-8">
        <p className="rounded-3xl bg-white px-6 py-4 text-lg font-medium">{text.farfoorGreeting}</p>
        <Farfoor className="motion-safe:animate-bob h-60 w-60" />
      </div>
    </section>
  );
}
