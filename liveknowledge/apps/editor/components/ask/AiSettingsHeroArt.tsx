// AI Settings' hero art (docs/specs/030-knowledgebase/search-and-ask.md "AI Settings"; Work Tracker 1695): the
// question the dialog opens on, Which AI. Dots fade in from the title's side; in the bottom right, rising off the band's
// foot, built-in AI's tile (a spark, a small one beside it bobbing twice, motion allowing), a switch between the two,
// set towards the third, the knowledgebase's own key on its tag. The title mark is a key with a spark. A module constant in the
// hero's tokens, so the band paints once and follows the theme and a tab's accent.
import {
  HERO_MOTION,
  HERO_PLACE,
  HERO_SVG,
  heroStar,
  heroTexture,
  type HeroArt,
} from '@liveworkspace/ui/dialog-hero';

/** The title mark: a key, a spark at its bow's far side. */
const KEY_GLYPH = (
  <g stroke="var(--hero-accent)" strokeWidth="1.6" strokeLinecap="round" fill="none">
    <circle cx="7" cy="12.5" r="3.6" />
    <path d="M9.6 10l6.4-6.4M13.6 6.4l2 2M11.8 8.2l1.6 1.6" />
    <path d={heroStar(15.5, 14.5, 3)} fill="var(--hero-accent)" stroke="none" />
  </g>
);

const PIECES = (
  <svg
    {...HERO_SVG}
    width="92"
    height="30"
    viewBox="0 0 92 30"
    className={`${HERO_PLACE.bottomRight} overflow-visible`}
    data-ai-settings-hero=""
  >
    {/* Built-In AI: a tile with its spark, running off the band's foot. */}
    <rect
      x="2"
      y="8"
      width="26"
      height="26"
      rx="7"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    <path d={heroStar(15, 19, 6.5)} fill="var(--hero-accent)" />
    <path className={HERO_MOTION.float} d={heroStar(24, 5, 2.6)} fill="var(--hero-accent)" />
    {/* The switch between the two, set towards the key. */}
    <rect
      x="33"
      y="15"
      width="22"
      height="11"
      rx="5.5"
      fill="var(--hero-wash)"
      stroke="var(--hero-line)"
    />
    <circle cx="49.5" cy="20.5" r="3.8" fill="var(--hero-accent)" />
    {/* Its Own Key: a tag holding a key. */}
    <rect
      x="60"
      y="8"
      width="30"
      height="26"
      rx="7"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    <g stroke="var(--hero-accent)" strokeWidth="1.8" strokeLinecap="round" fill="none">
      <circle cx="69" cy="19" r="4.2" />
      <path d="M73.2 19H84M80 19v3.6M83.5 19v2.6" />
    </g>
  </svg>
);

export const aiSettingsHeroArt: HeroArt = {
  name: 'ai-settings',
  glyph: KEY_GLYPH,
  texture: heroTexture('dots', { fade: true }),
  pieces: PIECES,
};
