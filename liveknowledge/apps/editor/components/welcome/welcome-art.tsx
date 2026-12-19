// The welcome wizard's hero art (docs/specs/030-knowledgebase/welcome-wizard.md "The modal"): a module constant, so
// the band paints once. Quiet on purpose (Work Tracker 1860): the band is plain paper, no texture and no pieces, and
// the title mark is an open book drawn in the hero accent. The shared header itself is unchanged.
import type { HeroArt } from '@liveworkspace/ui/dialog-hero';

/** The title mark: an open book. */
const BOOK_GLYPH = (
  <g
    fill="none"
    stroke="var(--hero-accent)"
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth="1.5"
  >
    <path d="M10 7.2c-1.7-1.2-4-1.7-6.5-1.5v9.6c2.5-.2 4.8.3 6.5 1.5 1.7-1.2 4-1.7 6.5-1.5V5.7c-2.5-.2-4.8.3-6.5 1.5Z" />
    <path d="M10 7.2v9.4" />
  </g>
);

export const welcomeHeroArt: HeroArt = {
  name: 'knowledge-welcome',
  glyph: BOOK_GLYPH,
  pieces: null,
};
