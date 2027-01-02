'use client';

// An offline item's picture, on its own so an editor's thumbnail can draw it without the rest of the Explorer
// (`@liveworkspace/explorer/local-preview`).

import { memo, type CSSProperties } from 'react';
import { BrandGlyph } from '@liveworkspace/brand';
import type { App } from '@liveworkspace/index-client';
import { siteOf } from '../words';

/**
 * An offline item's picture where nothing is drawn of it (one-explorer.md "Offline previews"): the logo of the app that
 * owns it, in its accent on a wash of that accent (owner, 2027-01-01), as a server file's "No preview yet" sheet is.
 * Drawn here, never fetched, so it shows with no connection. Fitted to its box, at most 40 px where the box is a large
 * card's (`iconSize` 32 or more) and 30 px on a phone or in any smaller one. `mark`: nothing beside it says Offline, so
 * the small crossed-out cloud is on its corner. Fills its box; the caller sizes and rounds it.
 */
export const LocalPreview = memo(function LocalPreview({
  app,
  iconSize,
  mark = false,
  className = '',
}: {
  app: App;
  iconSize: number;
  mark?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      data-local-preview={app}
      style={{ '--local-accent': siteOf(app).accent } as CSSProperties}
      className={`relative flex items-center justify-center overflow-hidden bg-[color-mix(in_srgb,var(--local-accent)_12%,white)] text-[var(--local-accent)] dark:bg-[color-mix(in_srgb,var(--local-accent)_18%,transparent)] ${className}`}
    >
      <BrandGlyph
        className={`h-[62%] w-[62%] ${iconSize < 32 ? 'max-h-[30px]' : 'max-h-10 max-sm:max-h-[30px]'}`}
      />
      {mark ? <OfflineMark app={app} small={iconSize < 18} /> : null}
    </span>
  );
});

// The crossed cloud on the app's accent, on the picture's lower right corner: still an Offline item at a glance.
export function OfflineMark({ app, small }: { app: App; small: boolean }) {
  const site = siteOf(app);
  const size = small ? 12 : 20;
  return (
    <span
      data-offline-mark=""
      style={{ '--local-accent': site.accent, width: size, height: size } as CSSProperties}
      className={`absolute flex items-center justify-center rounded-full bg-[var(--local-accent)] text-white ring-2 ring-white dark:ring-slate-900 ${small ? 'bottom-0.5 right-0.5' : 'bottom-1.5 right-1.5'}`}
    >
      <svg
        width={size - (small ? 4 : 7)}
        height={size - (small ? 4 : 7)}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M8.5 19.5h8a4 4 0 0 0 .9-7.9 5.5 5.5 0 0 0-10.3-1.3A4.5 4.5 0 0 0 7 19.4" />
        <path d="M4 4l16 16" />
      </svg>
    </span>
  );
}
