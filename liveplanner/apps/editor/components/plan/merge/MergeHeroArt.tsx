// The merge dialogs' hero art (docs/specs/026-plan/items.md "Merging cards"), drawn in the dialog hero header's tokens.
// Merge Into… (the picker naming the card to keep): baselines fading toward the title, and in the bottom right a
// card with an arrow curving from it into a second card edged in the accent, the arrow lifting
// twice, motion allowing. The merge view: a grid fading toward the title, and in the bottom right two cards
// side by side, joined by a bracket and an arrow to one card edged in the accent, which lifts twice. Neither
// has a centre piece. Title marks: an arrow into a card; two cards becoming one.
import {
  HERO_MOTION,
  HERO_PLACE,
  HERO_SVG,
  heroTexture,
  type HeroArt,
} from '@liveworkspace/ui/dialog-hero';

const LINES = {
  fill: 'none',
  stroke: 'var(--hero-line)',
  strokeWidth: 2,
  strokeLinecap: 'round',
} as const;

const INTO_PIECES = (
  <svg
    {...HERO_SVG}
    width="90"
    height="30"
    viewBox="0 0 90 30"
    className={HERO_PLACE.bottomRight}
    data-merge-into-art=""
  >
    <rect
      x="2"
      y="12"
      width="26"
      height="22"
      rx="4.5"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    <path d="M7 18.5h10M7 23.5h15" {...LINES} />
    <g className={HERO_MOTION.float}>
      <path d="M31 21c8-9 17-9 24-3" {...LINES} stroke="var(--hero-accent)" />
      <path d="M50.5 14.5l4.8 3.6-4.6 3.8" {...LINES} stroke="var(--hero-accent)" />
    </g>
    <rect
      x="58"
      y="8"
      width="30"
      height="28"
      rx="5"
      fill="var(--hero-plate)"
      stroke="var(--hero-accent)"
      strokeWidth="1.5"
    />
    <path d="M63.5 15h11M63.5 20.5h18M63.5 26h13" {...LINES} stroke="var(--hero-mark)" />
  </svg>
);

export const mergeIntoHeroArt: HeroArt = {
  name: 'merge-into',
  glyph: (
    <g fill="none" stroke="var(--hero-accent)" strokeWidth="1.75" strokeLinecap="round">
      <path d="M2.5 13c2-5 5-7 9-6.5" />
      <path d="M9.5 4.5l2.3 2-2 2.4" />
      <rect x="11.5" y="9" width="7" height="8.5" rx="2" />
    </g>
  ),
  texture: heroTexture('baseline', { fade: true }),
  pieces: INTO_PIECES,
};

const VIEW_PIECES = (
  <svg
    {...HERO_SVG}
    width="92"
    height="30"
    viewBox="0 0 92 30"
    className={HERO_PLACE.bottomRight}
    data-merge-view-art=""
  >
    {[2, 28].map((x) => (
      <g key={x}>
        <rect
          x={x}
          y="12"
          width="22"
          height="22"
          rx="4.5"
          fill="var(--hero-plate)"
          stroke="var(--hero-line)"
        />
        <path d={`M${x + 5} 19h8M${x + 5} 24h12`} {...LINES} />
      </g>
    ))}
    <path d="M13 9v-3h26v3M26 6v-2" {...LINES} />
    <path d="M52 22h6" {...LINES} stroke="var(--hero-accent)" />
    <path d="M55.5 19l3 3-3 3" {...LINES} stroke="var(--hero-accent)" />
    <g className={HERO_MOTION.float}>
      <rect
        x="62"
        y="8"
        width="28"
        height="28"
        rx="5"
        fill="var(--hero-plate)"
        stroke="var(--hero-accent)"
        strokeWidth="1.5"
      />
      <path d="M67.5 15h10M67.5 20.5h16M67.5 26h12" {...LINES} stroke="var(--hero-mark)" />
    </g>
  </svg>
);

export const mergeViewHeroArt: HeroArt = {
  name: 'merge-view',
  glyph: (
    <g fill="none" stroke="var(--hero-accent)" strokeWidth="1.75" strokeLinecap="round">
      <rect x="2" y="3" width="6.5" height="6.5" rx="1.75" />
      <rect x="2" y="11.5" width="6.5" height="6.5" rx="1.75" />
      <path d="M8.5 6.25h2.5v8h-2.5M11 10.25h2.5" />
      <rect x="13.5" y="6.5" width="5" height="7.5" rx="1.5" />
    </g>
  ),
  texture: heroTexture('grid', { fade: true }),
  pieces: VIEW_PIECES,
};
