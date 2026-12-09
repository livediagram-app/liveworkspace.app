import { Chip, GlyphDisc } from '@liveworkspace/ui';
import { TOURS, tourLength, type TourSite } from '../../lib/tours';

// A tour's poster (liveworkspace/docs/specs/006-media/tours.md "The tour card"): the site's still from its best step
// (`/tour-poster.webp`, in each site's public folder), a round play disc in the middle and the length in a chip at its
// corner. Its 16:9 box is reserved, so nothing moves as it paints. Decorative: the button round it carries the name.

/** The play triangle, nudged right by a twelfth of its box so it reads as centred in the disc (its weight sits left). */
const PLAY = (
  <svg viewBox="0 0 12 12" aria-hidden className="size-[42%] translate-x-[8%]">
    <path d="M2.5 1.2v9.6l8-4.8-8-4.8Z" fill="currentColor" />
  </svg>
);

export function TourPoster({
  site,
  className = '',
  disc = 48,
}: {
  site: TourSite;
  className?: string;
  /** The play disc's diameter in px. */
  disc?: number;
}) {
  return (
    <span
      aria-hidden
      className={`relative block aspect-video overflow-hidden bg-slate-900 ${className}`}
    >
      <img
        src="/tour-poster.webp"
        alt=""
        width={960}
        height={540}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover"
      />
      <GlyphDisc
        size={disc}
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white/95 text-slate-900 shadow-[0_8px_22px_rgb(0_0_0/0.35)] transition-transform duration-micro ease-out group-hover:scale-105 motion-reduce:transition-none"
      >
        {PLAY}
      </GlyphDisc>
      <Chip
        radius="sm"
        className="absolute right-1.5 bottom-1.5 bg-slate-950/80 px-1.5 py-0.5 text-[0.6875rem] font-semibold text-white tabular-nums"
      >
        {tourLength(TOURS[site].seconds)}
      </Chip>
    </span>
  );
}
