'use client';

import { lazy, Suspense, useRef, useState, type ReactNode } from 'react';
import { tourLabel, type TourSite } from '../../lib/tours';

// What opens a tour (liveworkspace/docs/specs/006-media/tours.md "The tour card"): a real button, whatever card the
// hero draws inside it, that holds the dialog. The player's code loads on the first press, so the landing page pays
// only for the button; nothing of the video loads before it.
const TourDialog = lazy(() => import('./TourDialog'));

export function TourTrigger({
  site,
  className = '',
  children,
}: {
  site: TourSite;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={button}
        type="button"
        aria-haspopup="dialog"
        aria-label={tourLabel(site)}
        data-tour={site}
        onClick={() => setOpen(true)}
        className={`group cursor-pointer text-left ${className}`}
      >
        {children}
      </button>
      {open ? (
        <Suspense fallback={null}>
          <TourDialog
            site={site}
            onClose={() => {
              setOpen(false);
              button.current?.focus();
            }}
          />
        </Suspense>
      ) : null}
    </>
  );
}
