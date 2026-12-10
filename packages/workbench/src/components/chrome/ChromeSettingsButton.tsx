'use client';

import type { ReactNode } from 'react';
import { HoverCard } from '@liveworkspace/ui';

// The footer's Settings button, the one every editor's ChromeControls draws (liveworkspace/docs/specs/004-index/
// footer-tools-menu.md "Where it sits"; blueprint FM12). An icon alone at every width, Button Labels or not (Work
// Tracker 1674): its accessible name is the host's `label`, and its hover card, titled "Settings", names it to a
// mouse or keyboard user on hover and on focus. `className` is the cluster's button class, the labelled padding
// included while Button Labels is on (as the bell takes it), so the space between it and its neighbours stays even.
export function ChromeSettingsButton({
  onOpen,
  label,
  description,
  className,
  children,
}: {
  onOpen: () => void;
  label: string;
  description?: string;
  className: string;
  // The app's settings glyph.
  children: ReactNode;
}) {
  return (
    <HoverCard title="Settings" description={description}>
      <button
        type="button"
        onClick={onOpen}
        aria-label={label}
        data-chrome-settings=""
        className={className}
      >
        {children}
      </button>
    </HoverCard>
  );
}
