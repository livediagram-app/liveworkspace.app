// The fallback glyphs for a feature card with no bespoke icon, re-exported by featureIcons.tsx.

import type { ReactNode } from 'react';
import { Prims } from '@liveplanner/ui';
import {
  lucideAppWindow,
  lucidePanelsTopLeft,
  lucideSquareKanban,
  lucideUsers,
} from '@liveworkspace/icons/lucide';
import { Glyph } from './glyph';

/** The glyph for a card with neither a bespoke icon nor a category one: a plain rounded square. */
export const FEATURE_FALLBACK_ICON: ReactNode = (
  <Glyph>
    <rect x="4" y="4" width="16" height="16" rx="3" />
  </Glyph>
);

/** Top-level feature category → glyph.
 *
 *  The fallback for a landing page with no bespoke icon of its own, and there
 *  are a lot of those: 107 of the 172 cards under the ten feature categories
 *  had no entry in FEATURE_ICONS, so nearly two thirds of the catalogue drew
 *  the SAME sky-blue `the-canvas` frame, and, because featureColours.ts fell
 *  back the same way, in the same grey. A grid where most tiles are identical
 *  stops being a catalogue and becomes decoration: the icon is there to tell
 *  you at a glance whether a card is about the palette or about sharing.
 *
 *  Keyed on the FIRST segment of `categorySlug`, so a nested landing
 *  (`palette/tools/data-elements`) inherits its top-level category's glyph
 *  rather than needing its own. Adding a bespoke entry to FEATURE_ICONS still
 *  wins, this is the floor, not a replacement for drawing the specific thing.
 */
export const FEATURE_CATEGORY_ICONS: Record<string, ReactNode> = {
  // A kanban board: Plan's boards, sheets, forms and dashboards.
  plan: (
    <Glyph>
      <Prims prims={lucideSquareKanban} />
    </Glyph>
  ),
  // A window with a title bar: the chrome around everything else.
  'user-interface': (
    <Glyph>
      <Prims prims={lucideAppWindow} />
    </Glyph>
  ),
  // A frame of panels: a project's tabs.
  tabs: (
    <Glyph>
      <Prims prims={lucidePanelsTopLeft} />
    </Glyph>
  ),
  // A folder tree.
  explorer: (
    <Glyph>
      <path d="M3 7a2 2 0 0 1 2-2h3l2 2h4a2 2 0 0 1 2 2v1" />
      <path d="M3 7v11a2 2 0 0 0 2 2h11" />
      <path d="M12 20h4M16 12h5M16 16h5" />
    </Glyph>
  ),
  // Two people.
  collaboration: (
    <Glyph>
      <Prims prims={lucideUsers} />
    </Glyph>
  ),
  // A wrench, matching the per-feature `tools` glyph above.
  tools: (
    <Glyph>
      <path d="M14.5 5.5a3.5 3.5 0 00-4.8 4.6l-6 6a1.5 1.5 0 002.1 2.1l6-6a3.5 3.5 0 004.6-4.8l-2.3 2.3-2-2 2.4-2.2z" />
    </Glyph>
  ),
  // A side panel with a magnifier in it.
  'search-panel': (
    <Glyph>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M14 4v16" />
      <circle cx="8" cy="10.5" r="2.5" />
      <path d="M9.9 12.4L12 14.5" />
    </Glyph>
  ),
  // A marquee with a pointer: choosing things is the whole category.
};
