import type { CSSProperties, ReactNode } from 'react';
import { tourLabel, type TourSite } from '../../lib/tours';
import { TourButton } from './TourButton';

// What opens a tour (liveworkspace/docs/specs/006-media/tours.md "The tour card"): a real button, whatever card the
// hero draws inside it, named "Watch the <app> tour, <length>", that holds the shared player. Rendered where the page
// is, the name is worked out there, so a server-drawn hero sends the client only the button.
export function TourTrigger({
  site,
  className,
  style,
  children,
}: {
  site: TourSite;
  className?: string;
  /** Where a hero places the card (an absolutely placed one's left, top and width). */
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <TourButton site={site} label={tourLabel(site)} className={className} style={style}>
      {children}
    </TourButton>
  );
}
