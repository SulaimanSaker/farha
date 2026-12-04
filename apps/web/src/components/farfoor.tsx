/** The mascot: a little gift box. Decorative, so hidden from screen readers. */
export function Farfoor({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 260 260" aria-hidden="true" className={className}>
      <rect x="45" y="105" width="170" height="135" rx="22" className="fill-grape" />
      <rect x="116" y="105" width="28" height="135" className="fill-coral" />
      <g transform="rotate(-9 130 70)">
        <rect x="32" y="62" width="196" height="42" rx="14" className="fill-coral" />
        <path
          d="M130 62C95 5 55 30 80 56c12 12 50 6 50 6s38 6 50-6c25-26-15-51-50 6z"
          className="fill-mint"
        />
      </g>
      <circle cx="90" cy="158" r="19" className="fill-white" />
      <circle cx="170" cy="158" r="19" className="fill-white" />
      <circle cx="94" cy="161" r="9" className="fill-plum" />
      <circle cx="166" cy="161" r="9" className="fill-plum" />
      <path
        d="M100 197q30 30 60 0"
        strokeWidth="8"
        strokeLinecap="round"
        className="stroke-cream fill-none"
      />
    </svg>
  );
}
