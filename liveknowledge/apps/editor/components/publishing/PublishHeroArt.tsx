// Publish to the Web's hero art (docs/specs/030-knowledgebase/publishing.md "The dialog"; Work Tracker 1706): rings
// spread from the bottom right; there a page goes by a dashed arrow into a browser window holding the help centre, the
// globe badge on it, its ring spreading twice, motion allowing. The title mark is a globe.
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
    <circle cx="10" cy="10" r="7.5" />
    <ellipse cx="10" cy="10" rx="3.2" ry="7.5" />
    <path d="M2.5 10h15" />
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
      x="2"
      y="12"
      width="19"
      height="25"
      rx="3.5"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    <rect x="5.5" y="16.5" width="10" height="2.8" rx="1.4" fill="var(--hero-mark)" />
    <rect x="5.5" y="21.5" width="12" height="2.2" rx="1.1" fill="var(--hero-line)" />
    <rect x="5.5" y="25.5" width="9" height="2.2" rx="1.1" fill="var(--hero-line)" />
    <path
      d="M24 23.5h7"
      fill="none"
      stroke="var(--hero-mark)"
      strokeWidth="1.5"
      strokeDasharray="2.5 3"
      strokeLinecap="round"
    />
    <path
      d="M30 20.5l3.2 3-3.2 3"
      fill="none"
      stroke="var(--hero-mark)"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <rect
      x="36"
      y="4"
      width="56"
      height="40"
      rx="6"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    <path d="M36 11.5H92" stroke="var(--hero-line)" />
    <circle cx="40.5" cy="7.8" r="1.2" fill="var(--hero-line)" />
    <circle cx="44.5" cy="7.8" r="1.2" fill="var(--hero-line)" />
    <circle cx="48.5" cy="7.8" r="1.2" fill="var(--hero-line)" />
    <rect x="53" y="5.6" width="26" height="4.4" rx="2.2" fill="var(--hero-soft)" />
    <rect x="41" y="16" width="9" height="2.4" rx="1.2" fill="var(--hero-line)" />
    <rect x="41" y="21" width="7" height="2.4" rx="1.2" fill="var(--hero-line)" />
    <rect x="41" y="26" width="9" height="2.4" rx="1.2" fill="var(--hero-line)" />
    <path d="M53.5 14v30" stroke="var(--hero-faint)" />
    <rect x="57" y="16" width="22" height="3.4" rx="1.7" fill="var(--hero-mark)" />
    <rect x="57" y="22.5" width="28" height="2.4" rx="1.2" fill="var(--hero-line)" />
    <rect x="57" y="27.5" width="21" height="2.4" rx="1.2" fill="var(--hero-line)" />
    <circle
      cx="89"
      cy="6"
      r="6.5"
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="1.25"
      className={HERO_MOTION.ring}
    />
    <circle cx="89" cy="6" r="6.5" fill="var(--hero-accent)" />
    <g fill="none" stroke="var(--hero-plate)" strokeWidth="1.1">
      <circle cx="89" cy="6" r="3.6" />
      <ellipse cx="89" cy="6" rx="1.6" ry="3.6" />
      <path d="M85.4 6h7.2" />
    </g>
  </svg>
);

export const publishHeroArt: HeroArt = {
  name: 'publish',
  glyph: GLYPH,
  texture: heroTexture('rings'),
  pieces: PIECES,
};
