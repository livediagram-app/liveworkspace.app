// Add a Video's and Add an Embed's hero art (docs/specs/030-site/video-and-embeds.md "In the editor";
// liveworkspace/docs/specs/004-index/dialog-hero-header.md), drawn in the dialog hero header's tokens. A video is a
// film's frame rising from the foot, its play disc in the accent, over its progress line; an embed is a page's window
// holding a second window framed in the accent. The title marks are a play disc and a frame within a frame.
import { HERO_PLACE, HERO_SVG, heroTexture, type HeroArt } from '@liveworkspace/ui/dialog-hero';

const line = {
  fill: 'none',
  stroke: 'var(--hero-accent)',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;
const plate = { fill: 'var(--hero-plate)', stroke: 'var(--hero-line)' } as const;

export const addVideoHeroArt: HeroArt = {
  name: 'add-video',
  glyph: (
    <g {...line}>
      <rect x="2.5" y="4" width="15" height="12" rx="3" />
      <path d="m8.5 7.5 4 2.5-4 2.5z" />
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
      <rect x="6" y="4" width="78" height="48" rx="6" {...plate} />
      <circle cx="45" cy="15" r="8" fill="var(--hero-accent)" />
      <path d="m42.5 11 6.5 4-6.5 4z" fill="var(--hero-plate)" />
      <rect x="14" y="25" width="62" height="3" rx="1.5" fill="var(--hero-mark)" opacity="0.3" />
      <rect x="14" y="25" width="24" height="3" rx="1.5" fill="var(--hero-mark)" />
    </svg>
  ),
};

export const addEmbedHeroArt: HeroArt = {
  name: 'add-embed',
  glyph: (
    <g {...line}>
      <rect x="2.5" y="3.5" width="15" height="13" rx="2.5" />
      <rect x="6" y="8" width="8" height="5" rx="1" />
    </g>
  ),
  texture: heroTexture('grid', { fade: true }),
  pieces: (
    <svg
      {...HERO_SVG}
      width="92"
      height="30"
      viewBox="0 0 92 30"
      className={HERO_PLACE.bottomRight}
    >
      <rect x="6" y="4" width="78" height="48" rx="6" {...plate} />
      {[13, 18, 23].map((x) => (
        <circle key={x} cx={x} cy="9.5" r="1.5" fill="var(--hero-mark)" opacity="0.5" />
      ))}
      <rect
        x="18"
        y="14"
        width="54"
        height="34"
        rx="4"
        fill="var(--hero-wash)"
        stroke="var(--hero-accent)"
        strokeWidth="1.5"
      />
      <rect x="25" y="19" width="24" height="3.5" rx="1.75" fill="var(--hero-accent)" />
      <rect
        x="25"
        y="25.5"
        width="40"
        height="3.5"
        rx="1.75"
        fill="var(--hero-mark)"
        opacity="0.4"
      />
    </svg>
  ),
};
