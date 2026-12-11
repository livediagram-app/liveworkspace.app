// The Suggestion Box reader's hero art (docs/specs/008-canvas/avatar-mode.md "The reader"; Work Tracker 1706), in the
// light readers' family: dots fade in; in the bottom right a written note, a dashed arc from it to the box with its
// slot, and on the arc a note in the accent on its way in, bobbing twice, motion allowing. The title mark is a note
// over the box.
import {
  HERO_MOTION,
  HERO_PLACE,
  HERO_SVG,
  heroTexture,
  type HeroArt,
} from '@liveworkspace/ui/dialog-hero';

const GLYPH = (
  <g
    fill="none"
    stroke="var(--hero-accent)"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect x="3" y="8.5" width="14" height="9" rx="2" />
    <path d="M7 12h6" />
    <rect x="7.5" y="2" width="5" height="5" rx="1" fill="var(--hero-accent)" stroke="none" />
  </g>
);

const PIECES = (
  <svg
    {...HERO_SVG}
    width="96"
    height="30"
    viewBox="0 0 96 30"
    className={`${HERO_PLACE.bottomRight} overflow-visible`}
  >
    <g transform="rotate(-8 12 24)">
      <rect
        x="2"
        y="15"
        width="19"
        height="18"
        rx="2.5"
        fill="var(--hero-wash)"
        stroke="var(--hero-line)"
      />
      <rect x="5.5" y="21" width="11" height="2.4" rx="1.2" fill="var(--hero-mark)" />
      <rect x="5.5" y="25.5" width="7" height="2.4" rx="1.2" fill="var(--hero-line)" />
    </g>
    <path
      d="M22 13.5C26 8 33 6 40 8.5"
      fill="none"
      stroke="var(--hero-mark)"
      strokeWidth="1.5"
      strokeDasharray="2.5 3"
      strokeLinecap="round"
    />
    <rect
      x="48"
      y="5"
      width="44"
      height="38"
      rx="6"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    <rect x="58" y="10.5" width="24" height="3.5" rx="1.75" fill="var(--hero-mark)" />
    <rect x="54" y="20" width="30" height="2.6" rx="1.3" fill="var(--hero-line)" />
    <rect x="54" y="25.5" width="20" height="2.6" rx="1.3" fill="var(--hero-line)" />
    <g className={HERO_MOTION.float}>
      {/* Low on the arc's end, clear of the close and its focus ring above it. */}
      <g transform="rotate(14 40 11)">
        <rect x="33" y="5.5" width="14" height="11" rx="2" fill="var(--hero-accent)" />
        <rect x="36" y="9" width="8" height="2.2" rx="1.1" fill="var(--hero-plate)" />
      </g>
    </g>
  </svg>
);

export const suggestionBoxHeroArt: HeroArt = {
  name: 'suggestion-box',
  glyph: GLYPH,
  texture: heroTexture('dots', { fade: true }),
  pieces: PIECES,
};
