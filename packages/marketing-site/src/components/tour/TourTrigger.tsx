import type { CSSProperties, ReactNode } from 'react';
import { tourLabel, tourLength, type TourSite } from '../../lib/tours';
import { TourButton } from './TourButton';

// What opens a tour (liveworkspace/docs/specs/006-media/tours.md "The tour card"): a real button, whatever card the
// hero draws inside it, named "Watch the <app> tour, <length>", that holds the shared player. Rendered where the page
// is, the name is worked out there, so a server-drawn hero sends the client only the button.
export function TourTrigger({
  site,
  at,
  poster,
  className,
  style,
  children,
}: {
  site: TourSite;
  /** Where to start, in seconds (a chapter's start); unset, where the visitor left off or the beginning. */
  at?: number;
  /** The poster the player shows until the first frame; unset, the site's `/tour-poster.webp`. */
  poster?: string;
  className?: string;
  /** Where a hero places the card (an absolutely placed one's left, top and width). */
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <TourButton
      site={site}
      at={at}
      poster={poster}
      label={at === undefined ? tourLabel(site) : `${tourLabel(site)}, from ${tourLength(at)}`}
      className={className}
      style={style}
    >
      {children}
    </TourButton>
  );
}
