// Start a Site's hero art (docs/specs/004-interface-design/site-editor.md; liveworkspace/docs/specs/004-index/
// dialog-hero-header.md), drawn in the dialog hero header's tokens: one page at the three breakpoints. A grid fading
// toward the title; in the bottom right a page's window rising from the edge, its headline and button in the accent;
// and, once the header is wide enough, the same page at Desktop, Tablet and Phone side by side, the phone bobbing
// twice, motion allowing. The title mark is a browser window with a plus.
import {
  HERO_MOTION,
  HERO_PLACE,
  HERO_SVG,
  heroTexture,
  type HeroArt,
} from '@liveworkspace/ui/dialog-hero';

/** A site: a browser window, its bar, and a plus for a new one. */
const SITE_GLYPH = (
  <g fill="none" stroke="var(--hero-accent)" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2.5" y="3.5" width="15" height="13" rx="2.5" strokeWidth="1.6" />
    <path d="M2.5 7.5h15M10 10v4M8 12h4" strokeWidth="1.6" />
  </g>
);

/** A page drawn at a breakpoint: a frame `w` x `h` at (x, y), its headline, lines and button scaled to it. */
function page(x: number, y: number, w: number, h: number, fill = 'var(--hero-plate)') {
  const pad = Math.max(3, w * 0.1);
  const inner = w - pad * 2;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="4" fill={fill} stroke="var(--hero-line)" />
      <rect
        x={x + pad}
        y={y + pad}
        width={inner * 0.7}
        height={h * 0.1}
        rx="1.5"
        fill="var(--hero-mark)"
      />
      <rect
        x={x + pad}
        y={y + pad + h * 0.17}
        width={inner * 0.55}
        height={h * 0.06}
        rx="1"
        fill="var(--hero-line)"
      />
      <rect
        x={x + pad}
        y={y + pad + h * 0.27}
        width={inner * 0.65}
        height={h * 0.06}
        rx="1"
        fill="var(--hero-line)"
      />
      <rect
        x={x + pad}
        y={y + pad + h * 0.4}
        width={inner * 0.35}
        height={h * 0.11}
        rx="2"
        fill="var(--hero-accent)"
      />
      <rect
        x={x + pad}
        y={y + h * 0.68}
        width={inner}
        height={h * 0.32 - pad}
        rx="2"
        fill="var(--hero-wash)"
      />
    </g>
  );
}

const PIECES = (
  <>
    {/* A page's window rising from the edge. */}
    <svg
      {...HERO_SVG}
      width="64"
      height="30"
      viewBox="0 0 64 30"
      className={HERO_PLACE.bottomRight}
    >
      <rect
        x="6"
        y="2"
        width="52"
        height="34"
        rx="4"
        fill="var(--hero-plate)"
        stroke="var(--hero-line)"
      />
      <path d="M6 9h52" stroke="var(--hero-line)" />
      <circle cx="11" cy="5.5" r="1.25" fill="var(--hero-line)" />
      <circle cx="15" cy="5.5" r="1.25" fill="var(--hero-line)" />
      <rect x="12" y="13" width="26" height="4" rx="1.5" fill="var(--hero-mark)" />
      <rect x="12" y="20" width="16" height="5" rx="2" fill="var(--hero-accent)" />
      <rect x="42" y="13" width="10" height="12" rx="2" fill="var(--hero-wash)" />
    </svg>
    {/* One page at Desktop, Tablet and Phone. */}
    <svg
      {...HERO_SVG}
      width="150"
      height="72"
      viewBox="0 0 150 72"
      overflow="visible"
      className={HERO_PLACE.centre}
      data-start-site-frames=""
    >
      {page(2, 10, 76, 54)}
      {page(86, 18, 34, 46)}
      <g className={HERO_MOTION.float}>{page(128, 26, 20, 38)}</g>
    </svg>
  </>
);

export const startSiteHeroArt: HeroArt = {
  name: 'start-site',
  glyph: SITE_GLYPH,
  texture: heroTexture('grid', { fade: true }),
  pieces: PIECES,
  centre: true,
};
