'use client';

import { lazy, Suspense, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { TourSite } from '../../lib/tours';

// The button inside TourTrigger (liveworkspace/docs/specs/006-media/tours.md "The tour card"): it holds the dialog,
// whose code loads on the first press, so the landing page pays only for this; nothing of the video loads before it.
// Its name comes from TourTrigger, worked out where the page renders, so the tour list stays off the client.
const TourDialog = lazy(() => import('./TourDialog'));

export function TourButton({
  site,
  label,
  className = '',
  style,
  children,
}: {
  site: TourSite;
  label: string;
  className?: string;
  /** Where a hero places the card (an absolutely placed one's left, top and width). */
  style?: CSSProperties;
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
        aria-label={label}
        data-tour={site}
        onClick={() => setOpen(true)}
        style={style}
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
