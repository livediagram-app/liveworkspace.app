'use client';

// Send To's glyphs (liveworkspace/docs/specs/004-index/send-to.md): the entry's paper plane, at a menu row's size and a
// toolbar's. The dialog's tiles wear their apps' logos (SendToDialog).
import { lucideGlyph } from '@liveworkspace/ui';
import { lucideSend } from '@liveworkspace/icons/lucide';
import { MENU_ICON_PX } from '../palette/menu-icon-base';

/** The entry's glyph: a paper plane, 14px in a menu row by default. */
export const SendToGlyph = lucideGlyph(lucideSend, MENU_ICON_PX);
