// Classes for the filters a phone keeps behind a button (see filters-area.tsx). They
// apply only where scripts run: without them the button could not work, so everything
// stays in view. A plain module, because server components need these as strings.

/** For what the button opens and closes. */
export const COLLAPSIBLE =
  '[@media(scripting:enabled)]:max-sm:group-data-[open=false]/filters:hidden';

/** For the button itself, which only phones show. */
export const PHONE_ONLY_BUTTON = 'hidden [@media(scripting:enabled)]:max-sm:block';
