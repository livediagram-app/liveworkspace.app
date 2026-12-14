'use client';

// Send To's glyphs (liveworkspace/docs/specs/004-index/send-to.md): the entry's paper plane, at a menu row's size and a
// toolbar's, and the two livedocuments tiles' own (a slide, a chart page). Plan and Knowledge Base wear their apps' logos.
import { lucideGlyph } from '@liveworkspace/ui';
import { lucideChartColumn, lucidePresentation, lucideSend } from '@liveworkspace/icons/lucide';
import { MENU_ICON_PX } from '../palette/menu-icon-base';

/** The entry's glyph: a paper plane, 14px in a menu row by default. */
export const SendToGlyph = lucideGlyph(lucideSend, MENU_ICON_PX);

/** Slide Deck's tile: a slide on its stand. */
export const SlideDeckGlyph = lucideGlyph(lucidePresentation, 20);

/** Infographic's tile: a page of bars. */
export const InfographicGlyph = lucideGlyph(lucideChartColumn, 20);
