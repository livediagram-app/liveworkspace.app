// The Calendar Wall reader's hero art (docs/specs/008-canvas/avatar-mode.md "The reader"; Work Tracker 1706): a grid
// fades in; in the bottom right a month on the wall, its rings and two weeks of days, today in the accent with its
// ring spreading twice, motion allowing, a note's tab on another day. The title mark is a calendar.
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
    <rect x="3" y="4.5" width="14" height="12.5" rx="2" />
    <path d="M3 8.5h14M7 2.75v3.5M13 2.75v3.5" />
    <rect x="11" y="11" width="3" height="3" rx=".6" fill="var(--hero-accent)" stroke="none" />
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
      x="16"
      y="5"
      width="70"
      height="38"
      rx="6"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    <path d="M16 13.5H86" stroke="var(--hero-line)" />
    <rect x="30" y="1.5" width="3" height="7" rx="1.5" fill="var(--hero-mark)" />
    <rect x="69" y="1.5" width="3" height="7" rx="1.5" fill="var(--hero-mark)" />
    <rect x="43" y="8" width="16" height="2.6" rx="1.3" fill="var(--hero-mark)" />
    <rect x="21" y="17" width="6" height="5" rx="1.2" fill="var(--hero-soft)" />
    <rect x="21" y="24" width="6" height="5" rx="1.2" fill="var(--hero-soft)" />
    <rect x="30.2" y="17" width="6" height="5" rx="1.2" fill="var(--hero-soft)" />
    <rect x="30.2" y="24" width="6" height="5" rx="1.2" fill="var(--hero-wash)" />
    <rect x="31.2" y="27.2" width="4" height="1.3" rx=".65" fill="var(--hero-mark)" />
    <rect x="39.4" y="17" width="6" height="5" rx="1.2" fill="var(--hero-soft)" />
    <rect x="39.4" y="24" width="6" height="5" rx="1.2" fill="var(--hero-soft)" />
    <rect x="48.599999999999994" y="17" width="6" height="5" rx="1.2" fill="var(--hero-soft)" />
    <rect x="48.599999999999994" y="24" width="6" height="5" rx="1.2" fill="var(--hero-soft)" />
    <rect x="57.8" y="24" width="6" height="5" rx="1.2" fill="var(--hero-soft)" />
    <rect x="67" y="17" width="6" height="5" rx="1.2" fill="var(--hero-soft)" />
    <rect x="67" y="24" width="6" height="5" rx="1.2" fill="var(--hero-soft)" />
    <rect x="76.19999999999999" y="17" width="6" height="5" rx="1.2" fill="var(--hero-soft)" />
    <rect x="76.19999999999999" y="24" width="6" height="5" rx="1.2" fill="var(--hero-soft)" />
    <rect
      x="57.3"
      y="16"
      width="8"
      height="7"
      rx="2"
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="1.25"
      className={HERO_MOTION.ring}
    />
    <rect x="57.3" y="16" width="8" height="7" rx="2" fill="var(--hero-accent)" />
  </svg>
);

export const calendarWallHeroArt: HeroArt = {
  name: 'calendar-wall',
  glyph: GLYPH,
  texture: heroTexture('grid', { fade: true }),
  pieces: PIECES,
};
