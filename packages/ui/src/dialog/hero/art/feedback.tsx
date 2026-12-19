// Send Feedback's hero art (liveworkspace/docs/specs/007-community/feedback.md "The window"; dialog-hero-header.md
// "Art"): a speech bubble rising from the band's foot, its words blocked out as skeleton bars beside a small face, and
// over its corner a larger face in the accent, smiling, bobbing twice, motion allowing. The title mark is a speech
// bubble with a smile. Every app's footer and landing page opens it (@liveworkspace/feedback), so it is shared art
// (@liveworkspace/ui/dialog-hero-art/feedback).
import { HERO_MOTION, HERO_PLACE, HERO_SVG, heroTexture, type HeroArt } from '../hero-art';

/** A speech bubble with a smile in it, in the accent. */
export const FEEDBACK_GLYPH = (
  <g
    fill="none"
    stroke="var(--hero-accent)"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3 4.5A1.5 1.5 0 0 1 4.5 3h11A1.5 1.5 0 0 1 17 4.5v8a1.5 1.5 0 0 1-1.5 1.5H8l-4 3.5V14h-.5A.5.5 0 0 1 3 13.5Z" />
    <path d="M7.5 9.5c1 1.2 4 1.2 5 0" />
    <path d="M8 6.8v.2M12 6.8v.2" />
  </g>
);

const PIECES = (
  <svg
    {...HERO_SVG}
    width="96"
    height="30"
    viewBox="0 0 96 30"
    overflow="visible"
    className={HERO_PLACE.bottomRight}
  >
    {/* The bubble, rising from the edge, its tail at the foot. */}
    <path
      d="M4 31V12a5 5 0 0 1 5-5h44a5 5 0 0 1 5 5v12a5 5 0 0 1-5 5H24l-7 5"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    {/* A small face, then the words blocked out as skeleton bars. */}
    <circle cx="17" cy="18" r="6" fill="var(--hero-wash)" stroke="var(--hero-line)" />
    <path
      d="M14.6 19.4c1 1.3 3.8 1.3 4.8 0"
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
    <circle cx="15" cy="16.4" r="0.8" fill="var(--hero-accent)" />
    <circle cx="19" cy="16.4" r="0.8" fill="var(--hero-accent)" />
    <rect x="27" y="14" width="22" height="3" rx="1.5" fill="var(--hero-mark)" />
    <rect x="27" y="20" width="15" height="3" rx="1.5" fill="var(--hero-line)" />
    {/* The larger face in the accent, over the bubble's corner, a faint ring around it. */}
    <circle cx="74" cy="12" r="15" fill="none" stroke="var(--hero-faint)" />
    <g className={HERO_MOTION.float}>
      <circle cx="74" cy="12" r="10" fill="var(--hero-accent)" />
      <path
        d="M69.5 14c1.5 2.4 7.5 2.4 9 0"
        fill="none"
        stroke="var(--hero-plate)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="70.5" cy="9.5" r="1.2" fill="var(--hero-plate)" />
      <circle cx="77.5" cy="9.5" r="1.2" fill="var(--hero-plate)" />
    </g>
    {/* A small face at the foot, the bubble's answer. */}
    <circle cx="90" cy="25" r="4.5" fill="var(--hero-wash)" stroke="var(--hero-line)" />
    <path
      d="M88.2 26c.7.9 2.9.9 3.6 0"
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="1"
      strokeLinecap="round"
    />
  </svg>
);

export const feedbackHeroArt: HeroArt = {
  name: 'feedback',
  glyph: FEEDBACK_GLYPH,
  texture: heroTexture('dots', { fade: true }),
  pieces: PIECES,
};
