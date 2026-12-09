// An app's tour's hero art (liveworkspace/docs/specs/006-media/tours.md "The player"): the app's intro video, a few
// minutes in chapters. Dots fade in from the title's side; in the bottom right, low under the header's buttons, a
// strip of three frames rises from the edge, the chapters, the middle one larger with a little canvas on it, and on it
// the accent's play badge, its ring spreading twice, motion allowing. The title mark is a play button over a strip.
// Shared, since every landing page plays its tour in it (@liveworkspace/ui/dialog-hero-art/tour).
import { HERO_MOTION, HERO_PLACE, HERO_SVG, heroTexture, type HeroArt } from '../hero-art';

/** A play button over a film strip's edge, in the accent. */
export const TOUR_GLYPH = (
  <g
    fill="none"
    stroke="var(--hero-accent)"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect x="2.5" y="3.5" width="15" height="13" rx="2" />
    <path d="M2.5 13.5h15M6 16.5v-3M10 16.5v-3M14 16.5v-3" />
    <path d="M8.5 6.25v4.5l3.75-2.25-3.75-2.25Z" />
  </g>
);

const PIECES = (
  <svg
    {...HERO_SVG}
    // Low enough to sit under the header's buttons (Full Screen, Close), as the walkthrough's screen does.
    width="70"
    height="36"
    viewBox="0 0 124 64"
    className={HERO_PLACE.bottomRight}
  >
    {/* The chapters either side, smaller and further back. */}
    <rect
      x="4"
      y="30"
      width="30"
      height="40"
      rx="4"
      fill="var(--hero-soft)"
      stroke="var(--hero-line)"
      strokeWidth="1.25"
    />
    <rect
      x="90"
      y="30"
      width="30"
      height="40"
      rx="4"
      fill="var(--hero-soft)"
      stroke="var(--hero-line)"
      strokeWidth="1.25"
    />
    <path
      d="M11 40h16M11 46h11M97 40h16M97 46h9"
      stroke="var(--hero-faint)"
      strokeWidth="1.25"
      strokeLinecap="round"
    />
    {/* The chapter playing, in front: a little canvas on it, two boxes joined. */}
    <rect
      x="28"
      y="12"
      width="68"
      height="58"
      rx="5"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
      strokeWidth="1.25"
    />
    <rect x="36" y="22" width="16" height="10" rx="2" fill="var(--hero-wash)" />
    <rect x="70" y="40" width="18" height="11" rx="2" fill="var(--hero-wash)" />
    <path d="M52 27h9v18.5h9" fill="none" stroke="var(--hero-line)" strokeWidth="1.25" />
    {/* The play badge on it, in the accent, its ring spreading twice. */}
    <circle
      cx="62"
      cy="44"
      r="10"
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="1.25"
      className={HERO_MOTION.ring}
    />
    <circle cx="62" cy="44" r="10" fill="var(--hero-accent)" />
    <path d="M59.25 39.5v9l7-4.5-7-4.5Z" fill="var(--hero-plate)" />
  </svg>
);

export const tourHeroArt: HeroArt = {
  name: 'tour',
  glyph: TOUR_GLYPH,
  texture: heroTexture('dots', { fade: true }),
  pieces: PIECES,
};
