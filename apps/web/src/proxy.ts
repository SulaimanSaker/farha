import { type NextRequest, NextResponse } from 'next/server';
import { hasLocale, localizedPath, preferredLocale } from './i18n/config';

/** Sends addresses without a language to the visitor's preferred one. */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (hasLocale(pathname.split('/')[1] ?? '')) return undefined;

  const url = request.nextUrl.clone();
  url.pathname = localizedPath(pathname, preferredLocale(request.headers.get('accept-language')));
  return NextResponse.redirect(url);
}

export const config = {
  // Leaves Next.js internals and the images folder alone. Everything else needs a language,
  // including unknown file names, so that they reach the translated 404 page. A new folder
  // or file in "public" must be added here.
  matcher: ['/((?!_next/|images/).*)'],
};
