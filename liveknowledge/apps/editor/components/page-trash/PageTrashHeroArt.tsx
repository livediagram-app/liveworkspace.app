// The page Trash's hero art (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "The page Trash"; Work Tracker
// 1706): a grid fades in; in the bottom right the bin, lid tilted, and the accent's Restore arrow lifting a page out to
// the dashed gap in the tree it left, the gap's ring spreading twice, motion allowing. The title mark is a bin with an
// arrow curling back.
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
    <path d="M3.5 5.5h13M8 5.5V3.5h4v2M5 5.5l.9 11.2a1 1 0 0 0 1 .8h6.2a1 1 0 0 0 1-.8L15 5.5" />
    <path d="M8.2 13.2a2.2 2.2 0 1 0 .6-2.6M8.3 8.6v2.2h2.2" />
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
      x="5"
      y="9.5"
      width="22"
      height="3.5"
      rx="1.75"
      fill="var(--hero-mark)"
      transform="rotate(-16 6 13)"
    />
    <path
      d="M7 16h19l-2 26H9Z"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
      strokeLinejoin="round"
    />
    <path d="M12.5 20v14M16.5 20v14M20.5 20v14" stroke="var(--hero-line)" strokeLinecap="round" />
    <path
      d="M22 11C30 2 48 1 58 15.5"
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    <path
      d="M54.2 14.4l4 1.5.6-4.2"
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M58 3h3.6l2.2 2.2V10H58Z"
      fill="none"
      stroke="var(--hero-mark)"
      strokeWidth="1.1"
      strokeLinejoin="round"
    />
    <rect x="67" y="4.6" width="20" height="3" rx="1.5" fill="var(--hero-mark)" />
    <path d="M61 11v28" stroke="var(--hero-line)" />
    <rect
      x="63.5"
      y="16"
      width="29"
      height="10"
      rx="3"
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="1.25"
      className={HERO_MOTION.ring}
    />
    <rect
      x="63.5"
      y="16"
      width="29"
      height="10"
      rx="3"
      fill="var(--hero-paper)"
      stroke="var(--hero-accent)"
      strokeWidth="1.25"
      strokeDasharray="2.5 2.2"
    />
    <path
      d="M67 17.5h3.6l2.2 2.2V24.5H67Z"
      fill="var(--hero-accent)"
      stroke="var(--hero-accent)"
      strokeWidth="1.1"
      strokeLinejoin="round"
    />
    <rect x="75.5" y="19.6" width="13" height="2.6" rx="1.3" fill="var(--hero-accent)" />
    <path
      d="M65 30h3.6l2.2 2.2V37H65Z"
      fill="none"
      stroke="var(--hero-mark)"
      strokeWidth="1.1"
      strokeLinejoin="round"
    />
    <rect x="74" y="31.8" width="16" height="2.6" rx="1.3" fill="var(--hero-line)" />
  </svg>
);

export const pageTrashHeroArt: HeroArt = {
  name: 'page-trash',
  glyph: GLYPH,
  texture: heroTexture('grid', { fade: true }),
  pieces: PIECES,
};
