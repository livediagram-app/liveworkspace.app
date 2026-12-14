// Test Rule's and Run Rule's tab question's hero art (liveworkspace/docs/specs/018-automations/blueprints/item-ui.md
// "Test Rule and Run Rule"; Work Tracker 1706), every app's: dots fade in; in the bottom right a file's tab strip, the
// tab the rule runs on raised in the accent with its bolt, its ring spreading twice, motion allowing, a pointer
// choosing it. The title mark is a tab strip.
import { HERO_MOTION, HERO_PLACE, HERO_SVG, heroTexture, type HeroArt } from '../hero-art';

const GLYPH = (
  <g
    fill="none"
    stroke="var(--hero-accent)"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect x="2.5" y="3.5" width="15" height="13" rx="2" />
    <path d="M2.5 8h15M13 3.5V8" />
    <path d="M4.5 3.5h3.5V8H2.5V5.5a2 2 0 0 1 2-2Z" fill="var(--hero-accent)" />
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
      x="32"
      y="16"
      width="62"
      height="28"
      rx="5"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    <rect
      x="35"
      y="10"
      width="17"
      height="7"
      rx="2.5"
      fill="var(--hero-soft)"
      stroke="var(--hero-line)"
    />
    <rect x="39" y="12.4" width="9" height="2.2" rx="1.1" fill="var(--hero-line)" />
    <rect
      x="75"
      y="10"
      width="17"
      height="7"
      rx="2.5"
      fill="var(--hero-soft)"
      stroke="var(--hero-line)"
    />
    <rect x="79" y="12.4" width="9" height="2.2" rx="1.1" fill="var(--hero-line)" />
    <rect
      x="53.5"
      y="5"
      width="20"
      height="12"
      rx="3.5"
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="1.25"
      className={HERO_MOTION.ring}
    />
    <rect x="53.5" y="5" width="20" height="12" rx="3.5" fill="var(--hero-accent)" />
    <path d="M60.3 7.3l-2.9 3.9h2l-.7 2.9 2.9-3.9h-2Z" fill="var(--hero-plate)" />
    <rect x="62.8" y="9.8" width="7" height="2.5" rx="1.25" fill="var(--hero-plate)" />
    <rect x="37" y="22" width="22" height="3" rx="1.5" fill="var(--hero-mark)" />
    <rect x="37" y="28.5" width="40" height="2.6" rx="1.3" fill="var(--hero-line)" />
    <path
      d="M68 17v9.2l2.4-2.2 1.7 3.6 1.8-.8-1.7-3.5 3.3-.3Z"
      fill="var(--hero-plate)"
      stroke="var(--hero-mark)"
      strokeWidth="1.1"
      strokeLinejoin="round"
    />
  </svg>
);

export const tabAskHeroArt: HeroArt = {
  name: 'tab-ask',
  glyph: GLYPH,
  texture: heroTexture('dots', { fade: true }),
  pieces: PIECES,
};
