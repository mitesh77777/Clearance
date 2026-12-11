import Link from "next/link";

export function BrandMark() {
  return (
    <svg viewBox="0 0 32 32" className="brand-mark" aria-hidden="true">
      <path
        fill="var(--brand-ribbon-top, var(--color-mint-ink))"
        d="M15 8c2-4 5-6 10-6h6c1 0 1 1 1 2-1 6-5 10-11 10h-9z"
      />
      <path fill="var(--color-brand-ribbon)" d="M8 19c2-3 5-5 9-5h10l-4 8H6z" />
      <path
        fill="var(--brand-ribbon-tip, var(--color-accent))"
        d="M5 22h18l-3 4c-2 3-4 4-8 4H5c-5 0-6-4-3-6z"
      />
    </svg>
  );
}

export function Wordmark() {
  return (
    <Link className="wordmark" href="/">
      <BrandMark />
      Clearance
    </Link>
  );
}
