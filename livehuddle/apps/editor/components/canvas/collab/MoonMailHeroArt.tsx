// Moon Mail's hero art, on the game's panel and its loading frame (docs/specs/009-elements/social-pieces.md "Arcade";
// Work Tracker 1706): dots fade in; in the bottom right a letter flying a dashed arc up to the moon, a few stars, the
// letter bobbing twice, motion allowing. The title mark is an envelope under a crescent.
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
    <rect x="2.5" y="6" width="12.5" height="9.5" rx="1.5" />
    <path d="M2.8 7l6 4.4 6-4.4" />
    <path
      d="M15.8 1.8a2.8 2.8 0 1 0 2.4 4.2 2.3 2.3 0 0 1-2.4-4.2Z"
      fill="var(--hero-accent)"
      stroke="none"
    />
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
    <path
      d="M10 5L10.84 7.16L13 8L10.84 8.84L10 11L9.16 8.84L7 8L9.16 7.16Z"
      fill="var(--hero-mark)"
    />
    <path
      d="M50 1.7999999999999998L50.616 3.384L52.2 4L50.616 4.616L50 6.2L49.384 4.616L47.8 4L49.384 3.384Z"
      fill="var(--hero-line)"
    />
    <path
      d="M28 1.2L28.504 2.496L29.8 3L28.504 3.504L28 4.8L27.496 3.504L26.2 3L27.496 2.496Z"
      fill="var(--hero-mark)"
    />
    <circle cx="80" cy="15" r="11" fill="var(--hero-plate)" stroke="var(--hero-line)" />
    <circle cx="76" cy="12" r="2.6" fill="var(--hero-soft)" />
    <circle cx="84" cy="19" r="3.2" fill="var(--hero-soft)" />
    <circle cx="83" cy="9.5" r="1.4" fill="var(--hero-soft)" />
    <path
      d="M4 30C16 26 28 20 37 15"
      fill="none"
      stroke="var(--hero-mark)"
      strokeWidth="1.5"
      strokeDasharray="2.5 3"
      strokeLinecap="round"
    />
    <g className={HERO_MOTION.float}>
      <g transform="rotate(-22 49 13)">
        <rect x="41" y="8" width="17" height="12" rx="2" fill="var(--hero-accent)" />
        <path
          d="M41.5 9l8 5.6 8-5.6"
          fill="none"
          stroke="var(--hero-plate)"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
      </g>
    </g>
  </svg>
);

export const moonMailHeroArt: HeroArt = {
  name: 'moon-mail',
  glyph: GLYPH,
  texture: heroTexture('dots', { fade: true }),
  pieces: PIECES,
};
