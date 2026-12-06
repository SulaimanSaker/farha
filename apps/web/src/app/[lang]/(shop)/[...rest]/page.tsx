import { notFound } from 'next/navigation';

/** Any unknown address shows the not-found page in the visitor's language. */
export default function UnknownPage() {
  notFound();
}
