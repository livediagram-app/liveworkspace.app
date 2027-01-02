// Enquiries' hero art (liveworkspace/docs/specs/004-index/dialog-hero-header.md), in the dialog hero header's tokens: a
// form rising from the foot with its button in the accent, and the answer it sent in front, already in the tray.
import { HERO_PLACE, HERO_SVG, heroTexture, type HeroArt } from '@liveworkspace/ui/dialog-hero';

const plate = { fill: 'var(--hero-plate)', stroke: 'var(--hero-line)' } as const;
const words = (x: number, y: number, width: number, fill = 'var(--hero-line)') => (
  <rect x={x} y={y} width={width} height="3.5" rx="1.75" fill={fill} />
);

export const enquiriesHeroArt: HeroArt = {
  name: 'enquiries',
  glyph: (
    <g
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2.5 11h4l1.5 2.5h4L13.5 11h4" />
      <path d="M5.2 4.5h9.6l2.7 6.5v4.5a1.5 1.5 0 0 1-1.5 1.5H4a1.5 1.5 0 0 1-1.5-1.5V11Z" />
    </g>
  ),
  texture: heroTexture('dots', { fade: true }),
  pieces: (
    <svg
      {...HERO_SVG}
      width="92"
      height="30"
      viewBox="0 0 92 30"
      className={HERO_PLACE.bottomRight}
    >
      <rect x="36" y="4" width="50" height="44" rx="5" {...plate} />
      <rect x="43" y="10" width="36" height="6" rx="2" fill="var(--hero-wash)" />
      <rect x="61" y="20" width="18" height="6" rx="3" fill="var(--hero-accent)" />
      <rect
        x="6"
        y="11"
        width="46"
        height="36"
        rx="5"
        fill="var(--hero-plate)"
        stroke="var(--hero-accent)"
        strokeWidth="1.5"
      />
      {words(13, 17, 20, 'var(--hero-accent)')}
      {words(13, 23.5, 31)}
    </svg>
  ),
};
