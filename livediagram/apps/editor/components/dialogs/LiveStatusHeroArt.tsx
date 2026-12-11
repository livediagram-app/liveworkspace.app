// Live Status's hero art (docs/specs/009-elements/live-status.md "The Live Status dialog"; Work Tracker 1706):
// status on the shape. Rings spread from the bottom right, a signal going out; there a globe (the address it is
// checked at), a dashed line to a diagram shape, and on its shoulder the status pill the canvas draws, its ring
// spreading twice, motion allowing. The title mark is a pulse line. A module constant in the hero's tokens, so the
// band paints once.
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
    <path d="M2.5 10.5h3.2l2.1-5.2 3.6 9.7 2.3-5.6h3.8" />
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
    <circle cx="11" cy="20" r="8.5" fill="var(--hero-plate)" stroke="var(--hero-line)" />
    <ellipse
      cx="11"
      cy="20"
      rx="3.6"
      ry="8.5"
      fill="none"
      stroke="var(--hero-mark)"
      strokeWidth="1"
    />
    <path d="M2.5 20h17" stroke="var(--hero-mark)" strokeWidth="1" />
    <path
      d="M22.5 21.5H32"
      fill="none"
      stroke="var(--hero-mark)"
      strokeWidth="1.5"
      strokeDasharray="2.5 3"
      strokeLinecap="round"
    />
    <rect
      x="35"
      y="9"
      width="46"
      height="32"
      rx="6"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    <rect x="41" y="20" width="21" height="3.5" rx="1.75" fill="var(--hero-mark)" />
    <rect x="41" y="27" width="14" height="3" rx="1.5" fill="var(--hero-line)" />
    <rect
      x="60"
      y="2.5"
      width="33"
      height="13"
      rx="6.5"
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="1.25"
      className={HERO_MOTION.ring}
    />
    <rect x="60" y="2.5" width="33" height="13" rx="6.5" fill="var(--hero-accent)" />
    <circle cx="67" cy="9" r="2.4" fill="var(--hero-plate)" />
    <rect x="72" y="7.6" width="15" height="2.8" rx="1.4" fill="var(--hero-plate)" />
  </svg>
);

export const liveStatusHeroArt: HeroArt = {
  name: 'live-status',
  glyph: GLYPH,
  texture: heroTexture('rings'),
  pieces: PIECES,
};
