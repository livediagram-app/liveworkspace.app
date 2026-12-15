import type { ReactNode } from 'react';
import { Glyph } from './glyph';

/** The Plan category's AI features' glyphs (Describe a Plan, Edit with AI, Add a Card from a Photo), spread into
 *  FEATURE_ICONS (featureIcons.tsx). Outline glyphs, `currentColor`, as every feature card's. */
export const AI_ICONS: Record<string, ReactNode> = {
  // A note of words with a sparkle at its corner, beside the board's columns it becomes: a plan drafted from words.
  'describe-a-plan': (
    <Glyph>
      <rect x="3" y="4" width="9" height="11" rx="1.5" />
      <path d="M5.5 8h4M5.5 11h2.5" />
      <path d="M8.5 1.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" />
      <path d="M15 9h6v11h-6zM18 9v11M15 13h3" />
      <path d="M12 17.5h1.5" />
    </Glyph>
  ),
  // A card on a board with a sparkle over its corner and a tick on it: AI asked to change the open tab, and done.
  'plan-ai': (
    <Glyph>
      <rect x="3" y="7" width="14" height="13" rx="2" />
      <path d="M6 11.5h6M6 15h4" />
      <path d="M12 16.5l1.5 1.5 2.5-3" />
      <path d="M18.5 2l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z" />
    </Glyph>
  ),
  // A camera whose photo becomes a card beside it: a card added from a photo of an object.
  'card-from-photo': (
    <Glyph>
      <path d="M11 6.5H8.5L7.3 5H4.7L3.5 6.5H2.8A1.3 1.3 0 001.5 7.8v6.4a1.3 1.3 0 001.3 1.3h8.2" />
      <circle cx="6" cy="11" r="2.2" />
      <rect x="13" y="4" width="9.5" height="13" rx="1.5" />
      <path d="M15.5 8h4.5M15.5 11h3" />
      <path d="M11 19.5h11" />
    </Glyph>
  ),
};
