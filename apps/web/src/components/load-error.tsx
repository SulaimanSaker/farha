/** Shown when the API could not be reached or failed. */
export function LoadError({
  message,
  retry,
  href,
}: {
  message: string;
  retry: string;
  href: string;
}) {
  return (
    <div role="alert" className="py-16 text-center">
      <p className="mb-6 text-lg">{message}</p>
      {/* A full reload, so that the API really is asked again. */}
      <a
        href={href}
        className="bg-grape inline-flex min-h-11 items-center rounded-full px-8 font-bold text-white"
      >
        {retry}
      </a>
    </div>
  );
}
