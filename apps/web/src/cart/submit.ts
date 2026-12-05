import { type FormEvent, startTransition } from 'react';

/**
 * Sends a form to its action while keeping what was typed: React empties a form after
 * running its "action", also when the action failed. Without JavaScript the "action"
 * attribute does the sending.
 */
export const keepingInput =
  (action: (form: FormData) => void) => (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { submitter } = event.nativeEvent as SubmitEvent;
    const data = new FormData(event.currentTarget, submitter);
    startTransition(() => action(data));
  };
