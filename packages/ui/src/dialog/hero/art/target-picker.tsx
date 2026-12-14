// The target picker's hero art (liveworkspace/docs/specs/018-automations/automations.md "Steps in other apps";
// Work Tracker 1706), every app's: the Automations dots fading in; in the bottom right the rule's bolt, a dashed arc
// reaching across to a file in another app, the crosshair badge on it, its ring spreading twice, motion allowing. The
// title mark is a crosshair.
import { HERO_MOTION, HERO_PLACE, HERO_SVG, heroTexture, type HeroArt } from '../hero-art';

const GLYPH = (
  <g
    fill="none"
    stroke="var(--hero-accent)"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="10" cy="10" r="6" />
    <path d="M10 1.75v3.5M10 14.75v3.5M1.75 10h3.5M14.75 10h3.5" />
    <circle cx="10" cy="10" r="1.8" fill="var(--hero-accent)" stroke="none" />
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
      width="17"
      height="17"
      rx="5.5"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    <path d="M11.7 15.3l-4.5 6h3l-1 4.4 4.5-6h-3Z" fill="var(--hero-mark)" />
    <path
      d="M21.5 15.5C29 6.5 41 5 48.5 11"
      fill="none"
      stroke="var(--hero-mark)"
      strokeWidth="1.5"
      strokeDasharray="2.5 3"
      strokeLinecap="round"
    />
    <path
      d="M45.2 11.6l3.6-.3-.9-3.4"
      fill="none"
      stroke="var(--hero-mark)"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <rect
      x="51"
      y="9"
      width="35"
      height="32"
      rx="6"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    <rect x="56" y="14" width="8.5" height="8.5" rx="2.6" fill="var(--hero-wash)" />
    <rect x="67.5" y="15.5" width="12" height="3" rx="1.5" fill="var(--hero-mark)" />
    <rect x="56" y="27" width="24" height="2.6" rx="1.3" fill="var(--hero-line)" />
    <rect x="56" y="32.5" width="17" height="2.6" rx="1.3" fill="var(--hero-line)" />
    <circle
      cx="84"
      cy="10"
      r="6.5"
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="1.25"
      className={HERO_MOTION.ring}
    />
    <circle cx="84" cy="10" r="6.5" fill="var(--hero-accent)" />
    <g fill="none" stroke="var(--hero-plate)" strokeWidth="1.2" strokeLinecap="round">
      <circle cx="84" cy="10" r="2.5" />
      <path d="M84 4.9v1.6M84 13.5v1.6M78.9 10h1.6M87.5 10h1.6" />
    </g>
  </svg>
);

export const targetPickerHeroArt: HeroArt = {
  name: 'target-picker',
  glyph: GLYPH,
  texture: heroTexture('dots', { fade: true }),
  pieces: PIECES,
};
