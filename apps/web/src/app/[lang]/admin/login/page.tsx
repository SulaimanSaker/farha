import { notFound, redirect } from 'next/navigation';
import { pageTitle } from '../../../../admin/page-title';
import { currentStaff } from '../../../../admin/session';
import { LoginForms } from '../../../../components/admin/login-forms';
import { LanguageSwitch } from '../../../../components/language-switch';
import { hasLocale, otherLocale } from '../../../../i18n/config';
import { getDictionary } from '../../../../i18n/dictionaries';

export async function generateMetadata({ params }: PageProps<'/[lang]/admin/login'>) {
  const { lang } = await params;
  return pageTitle(lang, (text) => text.staffLoginTitle);
}

export default async function LoginPage({ params }: PageProps<'/[lang]/admin/login'>) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const text = getDictionary(lang);
  const staff = await currentStaff();
  if (staff && staff !== 'unknown') redirect(`/${lang}/admin`);

  return (
    <main className="mx-auto flex w-full max-w-md grow flex-col gap-6 px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <a href={`/${lang}`} className="inline-flex min-h-11 items-center underline">
          {text.adminViewStore}
        </a>
        <LanguageSwitch target={otherLocale(lang)} label={text.languageSwitch} />
      </div>
      <h1 className="font-display text-4xl font-extrabold">{text.staffLoginTitle}</h1>
      <LoginForms locale={lang} />
    </main>
  );
}
