// The Configure panels' hero arts (docs/specs/026-plan/configure.md "The panel"), drawn in the dialog hero header's
// tokens as Configure Board's is (BoardConfigureHeroArt): each a faint texture fading toward the title and, in the
// bottom right, the surface being set up, one piece of it bobbing twice, motion allowing.
// - Sheet: a grid, its header row frozen above a dashed line, a column being widened.
// - Form: a page of questions, its send button lifted.
// - Dashboard: three slots, one lifted out of its dashed place.
// - Chart: bars rising, the tallest bobbing.
// - Slot: one slot with its toolbar over it.
import type { ReactNode } from 'react';
import {
  HERO_MOTION,
  HERO_PLACE,
  HERO_SVG,
  heroTexture,
  type HeroArt,
} from '@liveworkspace/ui/dialog-hero';

const plate = { fill: 'var(--hero-plate)', stroke: 'var(--hero-line)' };

function corner(width: number, children: ReactNode) {
  return (
    <svg
      {...HERO_SVG}
      width={width}
      height="30"
      viewBox={`0 0 ${width} 30`}
      overflow="visible"
      className={HERO_PLACE.bottomRight}
    >
      {children}
    </svg>
  );
}

const lift = (children: ReactNode) => <g className={HERO_MOTION.float}>{children}</g>;

// ---- Sheet ----
const SHEET_GLYPH = (
  <g fill="var(--hero-accent)">
    <rect x="2" y="3" width="16" height="4" rx="1.25" />
    <rect x="2" y="8.5" width="7.25" height="3.5" rx="1" />
    <rect x="10.75" y="8.5" width="7.25" height="3.5" rx="1" />
    <rect x="2" y="13.5" width="7.25" height="3.5" rx="1" />
    <rect x="10.75" y="13.5" width="7.25" height="3.5" rx="1" />
  </g>
);

const SHEET_PIECES = corner(
  104,
  <>
    <rect x="2" y="4" width="100" height="32" rx="5" {...plate} />
    <rect x="2" y="4" width="100" height="8" rx="4" fill="var(--hero-soft)" />
    {[27, 52, 77].map((x) => (
      <line key={x} x1={x} x2={x} y1="4" y2="36" stroke="var(--hero-line)" />
    ))}
    <line
      x1="2"
      x2="102"
      y1="12"
      y2="12"
      stroke="var(--hero-mark)"
      strokeWidth="1.25"
      strokeDasharray="3 2"
    />
    <line x1="2" x2="102" y1="21" y2="21" stroke="var(--hero-line)" />
    {lift(
      <>
        <rect
          x="52"
          y="1"
          width="27"
          height="30"
          rx="3"
          fill="var(--hero-wash)"
          stroke="var(--hero-accent)"
        />
        <rect x="77.5" y="10" width="3" height="12" rx="1.5" fill="var(--hero-accent)" />
      </>,
    )}
  </>,
);

export const sheetConfigureHeroArt: HeroArt = {
  name: 'sheet-configure',
  glyph: SHEET_GLYPH,
  texture: heroTexture('grid', { fade: true }),
  pieces: SHEET_PIECES,
};

// ---- Form ----
const FORM_GLYPH = (
  <g fill="var(--hero-accent)">
    <rect x="4" y="2" width="12" height="3" rx="1.25" />
    <rect x="4" y="7" width="12" height="3.5" rx="1" />
    <rect x="4" y="12.5" width="12" height="3.5" rx="1" />
    <rect x="9" y="17" width="7" height="2" rx="1" />
  </g>
);

const FORM_PIECES = corner(
  80,
  <>
    <rect x="10" y="2" width="56" height="34" rx="5" {...plate} />
    <rect x="16" y="7" width="26" height="3" rx="1.5" fill="var(--hero-mark)" />
    <rect
      x="16"
      y="13"
      width="44"
      height="6"
      rx="2"
      fill="var(--hero-soft)"
      stroke="var(--hero-line)"
    />
    <rect
      x="16"
      y="22"
      width="44"
      height="6"
      rx="2"
      fill="var(--hero-soft)"
      stroke="var(--hero-line)"
    />
    {lift(<rect x="46" y="-3" width="26" height="9" rx="4.5" fill="var(--hero-accent)" />)}
  </>,
);

export const formConfigureHeroArt: HeroArt = {
  name: 'form-configure',
  glyph: FORM_GLYPH,
  texture: heroTexture('dots', { fade: true }),
  pieces: FORM_PIECES,
};

// ---- Dashboard ----
const DASHBOARD_GLYPH = (
  <g fill="var(--hero-accent)">
    <rect x="2" y="2.5" width="9" height="7" rx="1.75" />
    <rect x="12.5" y="2.5" width="5.5" height="7" rx="1.75" />
    <rect x="2" y="11" width="16" height="6.5" rx="1.75" />
  </g>
);

const DASHBOARD_PIECES = corner(
  100,
  <>
    <rect x="2" y="6" width="44" height="14" rx="4" {...plate} />
    <rect x="2" y="23" width="96" height="14" rx="4" {...plate} />
    <rect
      x="50"
      y="6"
      width="48"
      height="14"
      rx="4"
      fill="none"
      stroke="var(--hero-mark)"
      strokeWidth="1.25"
      strokeDasharray="3 3"
    />
    {lift(
      <g transform="rotate(-5 74 10)">
        <rect
          x="52"
          y="1"
          width="44"
          height="14"
          rx="4"
          fill="var(--hero-wash)"
          stroke="var(--hero-accent)"
        />
        <rect x="57" y="5" width="16" height="3" rx="1.5" fill="var(--hero-accent)" />
      </g>,
    )}
  </>,
);

export const dashboardConfigureHeroArt: HeroArt = {
  name: 'dashboard-configure',
  glyph: DASHBOARD_GLYPH,
  texture: heroTexture('grid', { fade: true }),
  pieces: DASHBOARD_PIECES,
};

// ---- Chart ----
const CHART_GLYPH = (
  <g fill="var(--hero-accent)">
    <rect x="2.5" y="10" width="4" height="8" rx="1.25" />
    <rect x="8" y="5" width="4" height="13" rx="1.25" />
    <rect x="13.5" y="2" width="4" height="16" rx="1.25" />
  </g>
);

const CHART_PIECES = corner(
  88,
  <>
    <line x1="2" x2="86" y1="36" y2="36" stroke="var(--hero-line)" />
    <rect x="6" y="22" width="14" height="14" rx="3" {...plate} />
    <rect x="26" y="14" width="14" height="22" rx="3" {...plate} />
    <rect x="66" y="18" width="14" height="18" rx="3" {...plate} />
    {lift(
      <rect
        x="46"
        y="2"
        width="14"
        height="34"
        rx="3"
        fill="var(--hero-wash)"
        stroke="var(--hero-accent)"
      />,
    )}
  </>,
);

export const chartConfigureHeroArt: HeroArt = {
  name: 'chart-configure',
  glyph: CHART_GLYPH,
  texture: heroTexture('baseline', { fade: true }),
  pieces: CHART_PIECES,
};

// ---- Slot ----
const SLOT_GLYPH = (
  <g fill="var(--hero-accent)">
    <rect x="2" y="2.5" width="16" height="3.5" rx="1.25" />
    <rect x="2" y="7.5" width="16" height="10" rx="2" />
  </g>
);

const SLOT_PIECES = corner(
  72,
  <>
    <rect x="4" y="10" width="64" height="26" rx="5" {...plate} />
    <rect x="10" y="17" width="22" height="3" rx="1.5" fill="var(--hero-mark)" />
    {lift(
      <g>
        <rect
          x="26"
          y="0"
          width="40"
          height="9"
          rx="4.5"
          fill="var(--hero-wash)"
          stroke="var(--hero-accent)"
        />
        {[33, 43, 53].map((x) => (
          <circle key={x} cx={x + 3} cy="4.5" r="1.75" fill="var(--hero-accent)" />
        ))}
      </g>,
    )}
  </>,
);

export const slotConfigureHeroArt: HeroArt = {
  name: 'slot-configure',
  glyph: SLOT_GLYPH,
  texture: heroTexture('dots', { fade: true }),
  pieces: SLOT_PIECES,
};
