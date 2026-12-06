// Shows that a press does nothing while a change is being saved.
const WAITING = 'aria-disabled:cursor-wait aria-disabled:opacity-60';

export const MAIN_BUTTON = `${WAITING} bg-grape inline-flex min-h-12 cursor-pointer items-center justify-center rounded-full px-8 font-bold text-white`;
export const SECOND_BUTTON = `${WAITING} border-plum hover:bg-sunny inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full border-2 bg-white px-5 font-bold`;
export const DANGER_BUTTON = `${WAITING} bg-coral border-plum inline-flex min-h-12 cursor-pointer items-center justify-center rounded-full border-2 px-8 font-bold`;
export const FIELD = 'border-plum min-h-11 rounded-full border-2 bg-white px-4';
export const ERROR = 'bg-coral rounded-2xl px-4 py-3 font-medium';
