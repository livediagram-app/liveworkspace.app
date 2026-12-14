// The page picker's hero art, for Save as Page and Add a Page to Always in Context alike (Work Tracker 1706): dots
// fade in; in the bottom right the knowledgebase's tree on a plate, one page chosen, its row in the wash, its name and
// the tick in the accent, the tick's ring spreading twice, motion allowing. The title mark is a tree of pages.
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
    <rect x="2.5" y="2.5" width="7" height="4" rx="1.3" />
    <path d="M5 6.5v9h4M5 10.5h4" />
    <rect x="9.5" y="8.5" width="8" height="4" rx="1.3" />
    <rect x="9.5" y="13.5" width="8" height="4" rx="1.3" fill="var(--hero-accent)" />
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
      x="10"
      y="3"
      width="76"
      height="40"
      rx="6"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    <path
      d="M15 7.5h3.6l2.2 2.2V14.5H15Z"
      fill="none"
      stroke="var(--hero-mark)"
      strokeWidth="1.1"
      strokeLinejoin="round"
    />
    <rect x="24" y="9" width="26" height="3" rx="1.5" fill="var(--hero-mark)" />
    <path d="M18 16v24" stroke="var(--hero-line)" />
    <path
      d="M22 15.5h3.6l2.2 2.2V22.5H22Z"
      fill="none"
      stroke="var(--hero-mark)"
      strokeWidth="1.1"
      strokeLinejoin="round"
    />
    <rect x="31" y="17.2" width="22" height="2.6" rx="1.3" fill="var(--hero-line)" />
    <rect x="19.5" y="22.5" width="62" height="9.5" rx="3" fill="var(--hero-wash)" />
    <path
      d="M22 23.7h3.6l2.2 2.2V30.7H22Z"
      fill="var(--hero-accent)"
      stroke="var(--hero-accent)"
      strokeWidth="1.1"
      strokeLinejoin="round"
    />
    <rect x="31" y="25.9" width="27" height="2.9" rx="1.45" fill="var(--hero-accent)" />
    <path
      d="M22 34.5h3.6l2.2 2.2V41.5H22Z"
      fill="none"
      stroke="var(--hero-mark)"
      strokeWidth="1.1"
      strokeLinejoin="round"
    />
    <rect x="31" y="36.3" width="18" height="2.6" rx="1.3" fill="var(--hero-line)" />
    <circle
      cx="86"
      cy="27"
      r="5.5"
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="1.25"
      className={HERO_MOTION.ring}
    />
    <circle cx="86" cy="27" r="5.5" fill="var(--hero-accent)" />
    <path
      d="M83.2 27.1l2 2 3.6-4.2"
      fill="none"
      stroke="var(--hero-plate)"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const pagePickerHeroArt: HeroArt = {
  name: 'page-picker',
  glyph: GLYPH,
  texture: heroTexture('dots', { fade: true }),
  pieces: PIECES,
};
