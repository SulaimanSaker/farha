'use client';

import ShopError from '../(shop)/error';

/** The shop's error screen, in a main of its own: the dashboard has no shared one. */
export default function AdminError(props: Parameters<typeof ShopError>[0]) {
  return (
    <main className="grow px-6">
      <ShopError {...props} />
    </main>
  );
}
