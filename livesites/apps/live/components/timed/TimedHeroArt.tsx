// The timed changes' windows' hero art (docs/specs/040-publishing/timed-changes.md; liveworkspace/docs/specs/004-index/
// dialog-hero-header.md), drawn in the dialog hero header's tokens. Each is a page's window rising from the foot:
// Closed for the Holidays has a calendar with its last day marked, beside the page whose notice it puts up; Change
// Part of a Page has one part of the page framed in the accent; a notice's own window has the bar across its top; and
// These Words Are Covered has the rule's words in front of the ones waiting behind them.
import { HERO_PLACE, HERO_SVG, heroTexture, type HeroArt } from '@liveworkspace/ui/dialog-hero';
import type { ReactNode } from 'react';

const line = {
  fill: 'none',
  stroke: 'var(--hero-accent)',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;
const plate = { fill: 'var(--hero-plate)', stroke: 'var(--hero-line)' } as const;

const corner = (children: ReactNode) => (
  <svg {...HERO_SVG} width="92" height="30" viewBox="0 0 92 30" className={HERO_PLACE.bottomRight}>
    {children}
  </svg>
);
const words = (x: number, y: number, width: number, fill = 'var(--hero-line)') => (
  <rect x={x} y={y} width={width} height="3.5" rx="1.75" fill={fill} />
);

export const holidaysHeroArt: HeroArt = {
  name: 'closed-for-the-holidays',
  glyph: (
    <g {...line}>
      <rect x="3" y="4" width="14" height="13" rx="2.5" />
      <path d="M3 8h14M7 2.5v3M13 2.5v3M8 12.5h4" />
    </g>
  ),
  texture: heroTexture('dots', { fade: true }),
  pieces: corner(
    <>
      <rect x="34" y="6" width="54" height="40" rx="5" {...plate} />
      <path d="M34 15v-4a5 5 0 0 1 5-5h44a5 5 0 0 1 5 5v4Z" fill="var(--hero-accent)" />
      {words(50, 9, 22, 'var(--hero-plate)')}
      {words(58, 20, 22)}
      {words(58, 26, 15)}
      <rect x="6" y="10" width="40" height="36" rx="5" {...plate} />
      <path d="M6 17.5h40" stroke="var(--hero-line)" />
      {[12, 20, 28].map((x) => (
        <rect key={x} x={x} y="21" width="5" height="5" rx="1.5" fill="var(--hero-wash)" />
      ))}
      <rect x="36" y="21" width="5" height="5" rx="1.5" fill="var(--hero-accent)" />
    </>,
  ),
};

export const changePartHeroArt: HeroArt = {
  name: 'change-part',
  glyph: (
    <g {...line}>
      <rect x="2.5" y="3.5" width="15" height="13" rx="2.5" />
      <path d="M2.5 7.5h15M6.5 12h7" />
    </g>
  ),
  texture: heroTexture('grid', { fade: true }),
  pieces: corner(
    <>
      <rect x="6" y="4" width="78" height="48" rx="6" {...plate} />
      {words(14, 10, 30)}
      <rect
        x="12"
        y="17"
        width="42"
        height="10"
        rx="3"
        fill="var(--hero-wash)"
        stroke="var(--hero-accent)"
        strokeWidth="1.5"
      />
      {words(17, 20.25, 28, 'var(--hero-accent)')}
      <rect x="61" y="10" width="16" height="24" rx="3" fill="var(--hero-wash)" />
    </>,
  ),
};

export const noticeHeroArt: HeroArt = {
  name: 'notice',
  glyph: (
    <g {...line}>
      <rect x="2.5" y="3.5" width="15" height="13" rx="2.5" />
      <path d="M2.5 8.5h15M6.5 6h7" />
    </g>
  ),
  texture: heroTexture('dots', { fade: true }),
  pieces: corner(
    <>
      <rect x="6" y="4" width="78" height="48" rx="6" {...plate} />
      <path d="M6 15v-5a6 6 0 0 1 6-6h66a6 6 0 0 1 6 6v5Z" fill="var(--hero-accent)" />
      {words(28, 8, 34, 'var(--hero-plate)')}
      {words(14, 20, 36)}
      {words(14, 26, 24)}
      <rect x="61" y="20" width="16" height="14" rx="3" fill="var(--hero-wash)" />
    </>,
  ),
};

export const coveredHeroArt: HeroArt = {
  name: 'covered-words',
  glyph: (
    <g {...line}>
      <path d="M6.5 6.5V5a2 2 0 0 1 2-2H15a2 2 0 0 1 2 2v6.5a2 2 0 0 1-2 2h-1.5" />
      <rect x="3" y="6.5" width="10.5" height="10.5" rx="2" />
    </g>
  ),
  texture: heroTexture('grid', { fade: true }),
  pieces: corner(
    <>
      <rect
        x="36"
        y="4"
        width="48"
        height="40"
        rx="5"
        fill="var(--hero-wash)"
        stroke="var(--hero-line)"
      />
      {words(62, 10, 16)}
      {words(62, 16, 12)}
      <rect
        x="8"
        y="10"
        width="48"
        height="40"
        rx="5"
        fill="var(--hero-plate)"
        stroke="var(--hero-accent)"
        strokeWidth="1.5"
      />
      {words(16, 17, 30, 'var(--hero-accent)')}
      {words(16, 23.5, 20)}
    </>,
  ),
};
