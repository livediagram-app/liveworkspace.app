// The Notice Board reader's hero art (docs/specs/008-canvas/avatar-mode.md "The reader"; Work Tracker 1706): dots
// fade in from the title's side; in the bottom right the board on the wall with its notes pinned, the newest in the
// accent bobbing twice, motion allowing. The title mark is a pinned note.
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
    <rect x="3.5" y="5.5" width="13" height="11.5" rx="2" />
    <path d="M7 11h6M7 14h3.5" />
    <circle cx="10" cy="5" r="2" fill="var(--hero-accent)" />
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
      x="6"
      y="3"
      width="84"
      height="40"
      rx="5"
      fill="var(--hero-soft)"
      stroke="var(--hero-line)"
    />
    <g transform="rotate(-6 24 19)">
      <rect
        x="14"
        y="10"
        width="20"
        height="19"
        rx="2.5"
        fill="var(--hero-plate)"
        stroke="var(--hero-line)"
      />
      <rect x="18" y="17" width="12" height="2.4" rx="1.2" fill="var(--hero-line)" />
      <rect x="18" y="21.5" width="8" height="2.4" rx="1.2" fill="var(--hero-line)" />
      <circle cx="24" cy="12" r="2.1" fill="var(--hero-mark)" stroke="none" strokeWidth="1" />
    </g>
    <g transform="rotate(4 49 21)">
      <rect
        x="39"
        y="12"
        width="20"
        height="19"
        rx="2.5"
        fill="var(--hero-wash)"
        stroke="var(--hero-line)"
      />
      <rect x="43" y="19" width="12" height="2.4" rx="1.2" fill="var(--hero-line)" />
      <rect x="43" y="23.5" width="8" height="2.4" rx="1.2" fill="var(--hero-line)" />
      <circle cx="49" cy="14" r="2.1" fill="var(--hero-mark)" stroke="none" strokeWidth="1" />
    </g>
    <g transform="rotate(-3 73 16)" className={HERO_MOTION.float}>
      <rect
        x="63"
        y="7"
        width="20"
        height="19"
        rx="2.5"
        fill="var(--hero-accent)"
        stroke="var(--hero-accent)"
      />
      <rect x="67" y="14" width="12" height="2.4" rx="1.2" fill="var(--hero-plate)" />
      <rect x="67" y="18.5" width="8" height="2.4" rx="1.2" fill="var(--hero-plate)" />
      <circle
        cx="73"
        cy="9"
        r="2.1"
        fill="var(--hero-plate)"
        stroke="var(--hero-plate)"
        strokeWidth="1"
      />
    </g>
  </svg>
);

export const noticeBoardHeroArt: HeroArt = {
  name: 'notice-board',
  glyph: GLYPH,
  texture: heroTexture('dots', { fade: true }),
  pieces: PIECES,
};
