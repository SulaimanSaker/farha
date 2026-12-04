'use client';

import { useEffect } from 'react';

/**
 * Sets the tab title from inside a page. For the 404 page: the server sends its title,
 * but Next.js then redraws the page with the layout's title instead.
 */
export function DocumentTitle({ title }: { title: string }) {
  useEffect(() => {
    document.title = title;
  }, [title]);

  return null;
}
