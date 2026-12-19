// The Configure panels' hero arts (docs/specs/026-plan/configure.md "The panel"), drawn in the dialog hero header's
// tokens as Configure Board's is (BoardConfigureHeroArt): each a faint texture fading toward the title and, in the
// bottom right, the surface being set up, one piece of it bobbing twice, motion allowing.
// - Sheet: a grid, its header row frozen above a dashed line, a column being widened.
// - Form: a page of questions, its send button lifted.
// - Dashboard: three slots, one lifted out of its dashed place.
// - Chart: bars rising, the tallest bobbing.
// - Slot: one slot with its toolbar over it.
// Each piece stays in the band's lower part, at most 96 wide, 12px or more below the header's buttons even at the top
// of its bob: the still parts drawn from y 14 of its 30px box, the bobbing part from y 21 (CLEAR_TOP in the test).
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
  96,
  <>
    <rect x="2" y="14" width="92" height="24" rx="5" {...plate} />
    <rect x="2" y="14" width="92" height="6" rx="4" fill="var(--hero-soft)" />
    {[25, 48, 71].map((x) => (
      <line key={x} x1={x} x2={x} y1="14" y2="38" stroke="var(--hero-line)" />
    ))}
    <line
      x1="2"
      x2="94"
      y1="20"
      y2="20"
      stroke="var(--hero-mark)"
      strokeWidth="1.25"
      strokeDasharray="3 2"
    />
    <line x1="2" x2="94" y1="27" y2="27" stroke="var(--hero-line)" />
    {lift(
      <>
        <rect
          x="48"
          y="21"
          width="25"
          height="17"
          rx="3"
          fill="var(--hero-wash)"
          stroke="var(--hero-accent)"
        />
        <rect x="71.5" y="23" width="3" height="8" rx="1.5" fill="var(--hero-accent)" />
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
    <rect x="6" y="14" width="56" height="24" rx="5" {...plate} />
    <rect x="12" y="18" width="22" height="3" rx="1.5" fill="var(--hero-mark)" />
    <rect
      x="12"
      y="23"
      width="44"
      height="5"
      rx="2"
      fill="var(--hero-soft)"
      stroke="var(--hero-line)"
    />
    <rect
      x="12"
      y="30"
      width="44"
      height="5"
      rx="2"
      fill="var(--hero-soft)"
      stroke="var(--hero-line)"
    />
    {lift(<rect x="50" y="21" width="26" height="8" rx="4" fill="var(--hero-accent)" />)}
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
  96,
  <>
    <rect x="2" y="14" width="44" height="11" rx="4" {...plate} />
    <rect x="2" y="28" width="92" height="12" rx="4" {...plate} />
    <rect
      x="50"
      y="14"
      width="44"
      height="11"
      rx="4"
      fill="none"
      stroke="var(--hero-mark)"
      strokeWidth="1.25"
      strokeDasharray="3 3"
    />
    {lift(
      // Tilted 5 degrees, its raised corner about 2px above y: drawn from 23 so it tops out at 21.
      <g transform="rotate(-5 72 28)">
        <rect
          x="51"
          y="23"
          width="42"
          height="10"
          rx="4"
          fill="var(--hero-wash)"
          stroke="var(--hero-accent)"
        />
        <rect x="56" y="26.5" width="15" height="3" rx="1.5" fill="var(--hero-accent)" />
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
    <rect x="6" y="29" width="14" height="7" rx="3" {...plate} />
    <rect x="26" y="25" width="14" height="11" rx="3" {...plate} />
    <rect x="66" y="27" width="14" height="9" rx="3" {...plate} />
    {lift(
      <rect
        x="46"
        y="21"
        width="14"
        height="15"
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
    <rect x="4" y="14" width="64" height="24" rx="5" {...plate} />
    <rect x="10" y="18" width="20" height="3" rx="1.5" fill="var(--hero-mark)" />
    {lift(
      <g>
        <rect
          x="34"
          y="21"
          width="30"
          height="8"
          rx="4"
          fill="var(--hero-wash)"
          stroke="var(--hero-accent)"
        />
        {[41, 49, 57].map((x) => (
          <circle key={x} cx={x} cy="25" r="1.5" fill="var(--hero-accent)" />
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
