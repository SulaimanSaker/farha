/**
 * A plain square for a product with no picture yet: a tint of the brand colors with the
 * first letter of its name. Only for looks, so the name stays the only text.
 */
export function PicturePlaceholder({ name, className }: { name: string; className: string }) {
  // The first letter as a reader sees it, so that an emoji or an Arabic letter is not cut.
  const [first = ''] = [...new Intl.Segmenter().segment(name.trim())].map((part) => part.segment);
  return (
    <div
      aria-hidden="true"
      className={`bg-sunny/40 font-display text-plum/70 flex items-center justify-center text-5xl font-extrabold ${className}`}
    >
      {first}
    </div>
  );
}
