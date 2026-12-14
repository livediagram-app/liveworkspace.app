// Send To's hero art (liveworkspace/docs/specs/004-index/send-to.md "The dialog"): a selection going out to other apps.
// A faint dot grid fades in from the title's side, the canvas; in the bottom right two picked boxes, dashed round as a
// selection, send three dashed lines fanning out to three small destinations (a board, a page of lines, a slide), the
// slide in the accent, which bobs twice, motion allowing. The title mark is a paper plane. Every editor's Send To is
// workbench's one, so it lives here (@liveworkspace/ui/dialog-hero-art/send-to).
import { HERO_MOTION, HERO_PLACE, HERO_SVG, heroTexture, type HeroArt } from '../hero-art';

/** A paper plane, in the accent. */
export const SEND_TO_GLYPH = (
  <g
    fill="none"
    stroke="var(--hero-accent)"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M17 3 8.5 11.5" />
    <path d="M17 3 11.75 17l-3.25-5.5L3 8.25Z" />
  </g>
);

const PIECES = (
  <svg
    {...HERO_SVG}
    width="96"
    height="29"
    viewBox="0 0 132 40"
    className={`${HERO_PLACE.bottomRight} overflow-visible`}
  >
    {/* The selection: two boxes inside a dashed box. */}
    <rect
      x="2"
      y="8"
      width="36"
      height="28"
      rx="4"
      fill="none"
      stroke="var(--hero-mark)"
      strokeWidth="1.25"
      strokeDasharray="3 3"
    />
    <rect
      x="7"
      y="13"
      width="12"
      height="9"
      rx="2"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    <rect
      x="21"
      y="22"
      width="12"
      height="9"
      rx="2"
      fill="var(--hero-wash)"
      stroke="var(--hero-line)"
    />
    {/* Out to three places. */}
    <path
      d="M40 22C56 22 60 8 76 8M40 22h36M40 22c16 0 20 14 36 14"
      fill="none"
      stroke="var(--hero-mark)"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeDasharray="2.5 3"
    />
    {/* A board of columns. */}
    <rect
      x="80"
      y="1"
      width="18"
      height="14"
      rx="3"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    <path d="M86 3v10M92 3v10" stroke="var(--hero-line)" strokeWidth="1" />
    {/* A page of lines. */}
    <rect
      x="80"
      y="18"
      width="18"
      height="22"
      rx="3"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    <path
      d="M84 24h10M84 29h7M84 34h10"
      stroke="var(--hero-line)"
      strokeWidth="1.25"
      strokeLinecap="round"
    />
    {/* The slide, in the accent. */}
    <g className={HERO_MOTION.float}>
      <rect x="104" y="10" width="26" height="18" rx="3.5" fill="var(--hero-accent)" />
      <path
        d="M109 16h12M109 21h8"
        stroke="var(--hero-plate)"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </g>
  </svg>
);

export const sendToHeroArt: HeroArt = {
  name: 'send-to',
  glyph: SEND_TO_GLYPH,
  texture: heroTexture('dots', { fade: true }),
  pieces: PIECES,
};
