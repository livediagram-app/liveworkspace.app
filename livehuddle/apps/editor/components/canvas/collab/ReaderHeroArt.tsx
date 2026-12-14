// The element reader's hero art, for every piece without a drawing of its own (a sticky, text, an image, an idle
// Screen; docs/specs/008-canvas/avatar-mode.md "The reader"; Work Tracker 1706): dots fade in; in the bottom right a
// sticky on the floor, dashed lines widening to the same piece opened large, the expand badge on it, its ring
// spreading twice, motion allowing. The title mark is the expand arrows.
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
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M11.5 3.5h5v5M16.5 3.5l-5.5 5.5M8.5 16.5h-5v-5M3.5 16.5l5.5-5.5" />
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
    <rect
      x="4"
      y="20"
      width="12"
      height="11"
      rx="2.5"
      fill="var(--hero-wash)"
      stroke="var(--hero-line)"
    />
    <path
      d="M16.5 20 37 6.5M16.5 31 37 40"
      fill="none"
      stroke="var(--hero-mark)"
      strokeWidth="1.25"
      strokeDasharray="2 2.5"
      strokeLinecap="round"
    />
    <rect
      x="37"
      y="5"
      width="46"
      height="36"
      rx="6"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    <rect x="44" y="13" width="22" height="3.5" rx="1.75" fill="var(--hero-mark)" />
    <rect x="44" y="20" width="30" height="2.6" rx="1.3" fill="var(--hero-line)" />
    <rect x="44" y="25.5" width="24" height="2.6" rx="1.3" fill="var(--hero-line)" />
    <circle
      cx="82"
      cy="7.5"
      r="6"
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="1.25"
      className={HERO_MOTION.ring}
    />
    <circle cx="82" cy="7.5" r="6" fill="var(--hero-accent)" />
    <path
      d="M79.2 10.3l5.6-5.6M81.6 4.7h3.2v3.2M79.2 7.1v3.2h3.2"
      fill="none"
      stroke="var(--hero-plate)"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const readerHeroArt: HeroArt = {
  name: 'reader',
  glyph: GLYPH,
  texture: heroTexture('dots', { fade: true }),
  pieces: PIECES,
};
