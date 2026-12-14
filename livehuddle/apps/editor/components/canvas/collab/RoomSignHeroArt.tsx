// The Room Sign reader's hero art, both its states (docs/specs/009-elements/screen-and-room-sign.md "Room Sign";
// Work Tracker 1706): rings spread from the bottom right; there a door and beside it the room's sign, its status light
// in the accent, the light's ring spreading twice, motion allowing. The title mark is a door with its light.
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
    <path d="M4 17.5V4a1.5 1.5 0 0 1 1.5-1.5h6A1.5 1.5 0 0 1 13 4v13.5M2.5 17.5h12" />
    <circle cx="10.3" cy="10.5" r=".6" fill="var(--hero-accent)" />
    <circle cx="16.5" cy="5" r="2" fill="var(--hero-accent)" stroke="none" />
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
      x="20"
      y="5"
      width="28"
      height="38"
      rx="3.5"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    <rect x="25" y="10" width="18" height="11" rx="2" fill="var(--hero-soft)" />
    <circle cx="42.5" cy="27" r="1.7" fill="var(--hero-mark)" />
    <rect
      x="54"
      y="8"
      width="38"
      height="19"
      rx="5"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    <circle
      cx="62"
      cy="17.5"
      r="3.8"
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="1.25"
      className={HERO_MOTION.ring}
    />
    <circle cx="62" cy="17.5" r="3.8" fill="var(--hero-accent)" />
    <rect x="69" y="13.5" width="17" height="3" rx="1.5" fill="var(--hero-mark)" />
    <rect x="69" y="19.5" width="11" height="2.6" rx="1.3" fill="var(--hero-line)" />
  </svg>
);

export const roomSignHeroArt: HeroArt = {
  name: 'room-sign',
  glyph: GLYPH,
  texture: heroTexture('rings'),
  pieces: PIECES,
};
