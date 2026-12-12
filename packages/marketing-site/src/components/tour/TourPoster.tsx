import { Chip, GlyphDisc } from '@liveworkspace/ui';
import { TOURS, tourLength, type TourSite } from '../../lib/tours';

// A tour's poster (liveworkspace/docs/specs/006-media/tours.md "The tour card"): the site's still from its best step
// (`/tour-poster.webp`, in each site's public folder), a round play disc in the middle and the length in a chip at its
// corner. Its 16:9 box is reserved, so nothing moves as it paints. Decorative: the button round it carries the name.
// A card on a light ground can add a light poster (`light`, the tour's own app window from the same frame): it shows
// in the light theme and the usual one in dark, switching with the theme, and only the one showing loads.

/** The play triangle, its box centred in the disc and sized by the disc's font size (`discClassName` sets both, a
 *  whole pixel each, with an even margin either side), so the optical audit finds its ink on the disc's centre. */
const PLAY = (
  <svg viewBox="0 0 12 12" aria-hidden className="size-[1em]">
    <path d="M2 1.2v9.6l8-4.8-8-4.8Z" fill="currentColor" />
  </svg>
);

export function TourPoster({
  site,
  className = '',
  fill = false,
  discClassName = 'size-12 text-[20px]',
  showLength = true,
  light,
  src = '/tour-poster.webp',
}: {
  site: TourSite;
  className?: string;
  /** Fill the box the card gives it (its preview's) instead of keeping 16:9; the still is cropped to fit. */
  fill?: boolean;
  /** The play disc's size and its glyph's (a font size, `size-12 text-[20px]`), so a card can size both by breakpoint. */
  discClassName?: string;
  /** The length chip; a thumbnail too small for it leaves it to the card's own words. */
  showLength?: boolean;
  /** A light poster for the light theme (`/tour-poster-light.webp`), the usual one kept for dark. */
  light?: string;
  /** The poster's path; unset, the site's own `/tour-poster.webp`. */
  src?: string;
}) {
  const img = 'absolute inset-0 h-full w-full object-cover';
  return (
    <span
      aria-hidden
      className={`relative block overflow-hidden ${light ? 'bg-slate-200 dark:bg-slate-900' : 'bg-slate-900'} ${fill ? 'h-full w-full' : 'aspect-video'} ${className}`}
    >
      {light ? (
        <img
          src={light}
          alt=""
          width={960}
          height={540}
          loading="lazy"
          decoding="async"
          className={`${img} dark:hidden`}
        />
      ) : null}
      <img
        src={src}
        alt=""
        width={960}
        height={540}
        loading="lazy"
        decoding="async"
        className={light ? `${img} hidden dark:block` : img}
      />
      <GlyphDisc
        className={`${discClassName} absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 ${light ? 'bg-slate-900/90 text-white group-hover:bg-slate-900 dark:bg-white/95 dark:text-slate-900 dark:group-hover:bg-white' : 'bg-white/95 text-slate-900 group-hover:bg-white'} shadow-[0_8px_22px_rgb(0_0_0/0.35)] transition-colors duration-micro ease-out motion-reduce:transition-none`}
      >
        {PLAY}
      </GlyphDisc>
      {showLength ? (
        <Chip
          radius="sm"
          className="absolute right-1.5 bottom-1.5 bg-slate-950/80 px-1.5 py-0.5 text-[0.6875rem] font-semibold text-white tabular-nums"
        >
          {tourLength(TOURS[site].seconds)}
        </Chip>
      ) : null}
    </span>
  );
}
