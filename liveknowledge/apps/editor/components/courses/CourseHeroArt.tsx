// The hero art of New Course and of a course's three panels in Build (docs/specs/030-knowledgebase/courses.md "Study and Build";
// liveworkspace/docs/specs/004-index/dialog-hero-header.md "Art"): Learners, Results and Configure each open from the
// course's bar at the view's foot as a popover, and each wears the hero band with art of its own. The popovers are
// narrow, so each draws one bottom-right piece and no centre piece; every colour is a token, and each moves once.
import {
  HERO_MOTION,
  HERO_PLACE,
  HERO_SVG,
  heroTexture,
  type HeroArt,
} from '@liveworkspace/ui/dialog-hero';

const GLYPH_STROKE = {
  fill: 'none',
  stroke: 'var(--hero-accent)',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

const MARK_STROKE = {
  fill: 'none',
  stroke: 'var(--hero-mark)',
  strokeWidth: 1.25,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

/** A person's disc: a head over shoulders, on a plate. */
function Person({ x, y, r = 9 }: { x: number; y: number; r?: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="var(--hero-plate)" stroke="var(--hero-line)" />
      <circle cx={x} cy={y - r * 0.22} r={r * 0.3} {...MARK_STROKE} />
      <path
        d={`M${x - r * 0.5} ${y + r * 0.58}c${r * 0.14}-${r * 0.42} ${r * 0.86}-${r * 0.42} ${r}  0`}
        {...MARK_STROKE}
      />
    </g>
  );
}

// Learners: three people along a dashed line to a calendar page, the due date ringed in the accent.
export const courseLearnersHeroArt: HeroArt = {
  name: 'course-learners',
  glyph: (
    <g {...GLYPH_STROKE}>
      <circle cx="7.5" cy="7" r="2.75" />
      <path d="M2.75 16c.6-2.9 2.5-4.25 4.75-4.25s4.15 1.35 4.75 4.25" />
      <path d="M13 4.6a2.6 2.6 0 0 1 0 4.9M14.75 11.9c1.4.6 2.2 1.9 2.5 4.1" />
    </g>
  ),
  texture: heroTexture('dots', { fade: true }),
  pieces: (
    <svg
      {...HERO_SVG}
      width="94"
      height="32"
      viewBox="0 0 128 44"
      className={HERO_PLACE.bottomRight}
    >
      <path
        d="M4 43C20 40 70 38 92 30"
        fill="none"
        stroke="var(--hero-mark)"
        strokeWidth="1.25"
        strokeDasharray="3 3"
        strokeLinecap="round"
      />
      <Person x={18} y={30} />
      <Person x={40} y={26} />
      <Person x={62} y={22} />
      <g transform="translate(92 6)">
        <rect
          x="0"
          y="4"
          width="26"
          height="26"
          rx="5"
          fill="var(--hero-plate)"
          stroke="var(--hero-line)"
        />
        <path d="M0 11h26" stroke="var(--hero-line)" />
        <path d="M7 1.5v5M19 1.5v5" {...MARK_STROKE} />
        <circle
          cx="13"
          cy="20"
          r="5"
          fill="none"
          stroke="var(--hero-accent)"
          strokeWidth="1.25"
          className={HERO_MOTION.ring}
        />
        <circle cx="13" cy="20" r="5" fill="var(--hero-accent)" />
      </g>
    </svg>
  ),
};

// Results: a short bar chart, its bars climbing past a dashed pass mark, the tallest in the accent with a tick over it.
export const courseResultsHeroArt: HeroArt = {
  name: 'course-results',
  glyph: (
    <g {...GLYPH_STROKE}>
      <path d="M3 16.5h14" />
      <path d="M5.5 16.5v-5M10 16.5V8M14.5 16.5V4.5" />
    </g>
  ),
  texture: heroTexture('grid', { fade: true }),
  pieces: (
    <svg
      {...HERO_SVG}
      width="84"
      height="32"
      viewBox="0 0 120 46"
      className={HERO_PLACE.bottomRight}
    >
      {[
        { x: 6, h: 14 },
        { x: 28, h: 22 },
        { x: 50, h: 18 },
        { x: 72, h: 28 },
      ].map(({ x, h }) => (
        <rect
          key={x}
          x={x}
          y={46 - h}
          width="16"
          height={h + 4}
          rx="4"
          fill="var(--hero-plate)"
          stroke="var(--hero-line)"
        />
      ))}
      <rect x="94" y="10" width="16" height="40" rx="4" fill="var(--hero-accent)" />
      <path d="M0 22h120" stroke="var(--hero-mark)" strokeWidth="1.25" strokeDasharray="3 3" />
      <g className={HERO_MOTION.float}>
        <circle
          cx="102"
          cy="5"
          r="4.5"
          fill="var(--hero-plate)"
          stroke="var(--hero-accent)"
          strokeWidth="1.25"
        />
        <path
          d="M100 5l1.4 1.4 2.6-2.7"
          fill="none"
          stroke="var(--hero-accent)"
          strokeWidth="1.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  ),
};

// Configure: the course's settings as a card of switches and a pass-mark slider, its handle in the accent.
export const courseSettingsHeroArt: HeroArt = {
  name: 'course-settings',
  glyph: (
    <g {...GLYPH_STROKE}>
      <path d="M3.5 6h6M13.5 6h3M3.5 14h3M10.5 14h6" />
      <circle cx="11.5" cy="6" r="2" />
      <circle cx="8.5" cy="14" r="2" />
    </g>
  ),
  texture: heroTexture('rings', { from: 'bottom-right' }),
  pieces: (
    <svg
      {...HERO_SVG}
      width="78"
      height="32"
      viewBox="0 0 116 48"
      className={HERO_PLACE.bottomRight}
    >
      <rect
        x="4"
        y="6"
        width="108"
        height="46"
        rx="8"
        fill="var(--hero-plate)"
        stroke="var(--hero-line)"
      />
      {/* Two switches: one on, one off. */}
      <path d="M14 17h34" {...MARK_STROKE} />
      <rect
        x="80"
        y="12"
        width="20"
        height="10"
        rx="5"
        fill="var(--hero-soft)"
        stroke="var(--hero-mark)"
      />
      <circle cx="95" cy="17" r="3.25" fill="var(--hero-mark)" />
      <path d="M14 31h26" {...MARK_STROKE} />
      <rect
        x="80"
        y="26"
        width="20"
        height="10"
        rx="5"
        fill="var(--hero-plate)"
        stroke="var(--hero-line)"
      />
      <circle cx="85" cy="31" r="3.25" fill="var(--hero-line)" />
      {/* The pass mark's slider. */}
      <path d="M14 44h86" stroke="var(--hero-line)" strokeWidth="2" strokeLinecap="round" />
      <path d="M14 44h62" stroke="var(--hero-mark)" strokeWidth="2" strokeLinecap="round" />
      <circle
        cx="76"
        cy="44"
        r="4.5"
        fill="none"
        stroke="var(--hero-accent)"
        strokeWidth="1.25"
        className={HERO_MOTION.ring}
      />
      <circle cx="76" cy="44" r="4.5" fill="var(--hero-accent)" />
    </svg>
  ),
};

// New Course: a course taking shape, three pages fanned along a dashed path to a finish flag, the newest page's plus in
// the accent.
export const newCourseHeroArt: HeroArt = {
  name: 'new-course',
  glyph: (
    <g {...GLYPH_STROKE}>
      <path d="M10 5.5C8.4 4.3 6.2 3.75 3 3.75v11.5c3.2 0 5.4.55 7 1.75 1.6-1.2 3.8-1.75 7-1.75V3.75c-3.2 0-5.4.55-7 1.75Z" />
      <path d="M10 5.5V17" />
    </g>
  ),
  texture: heroTexture('dots', { fade: true }),
  pieces: (
    <svg
      {...HERO_SVG}
      width="132"
      height="46"
      viewBox="0 0 132 46"
      className={HERO_PLACE.bottomRight}
    >
      <path
        d="M2 44C24 42 62 40 108 18"
        fill="none"
        stroke="var(--hero-mark)"
        strokeWidth="1.25"
        strokeDasharray="3 3"
        strokeLinecap="round"
      />
      {[
        { x: 22, y: 30, turn: -8 },
        { x: 48, y: 26, turn: -2 },
      ].map(({ x, y, turn }) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(${turn})`}>
          <rect
            x="-9"
            y="-12"
            width="18"
            height="24"
            rx="3"
            fill="var(--hero-plate)"
            stroke="var(--hero-line)"
          />
          <path d="M-5 -6h10M-5 -2h7M-5 2h9" {...MARK_STROKE} />
        </g>
      ))}
      <g transform="translate(76 22) rotate(5)">
        <rect
          x="-9"
          y="-12"
          width="18"
          height="24"
          rx="3"
          fill="var(--hero-plate)"
          stroke="var(--hero-line)"
          strokeDasharray="3 2"
        />
        <g className={HERO_MOTION.float}>
          <circle cx="0" cy="0" r="5.5" fill="var(--hero-accent)" />
          <path
            d="M0 -2.6v5.2M-2.6 0h5.2"
            stroke="var(--hero-plate)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </g>
      </g>
      {/* The finish: a flag on its pole where the path ends. */}
      <path d="M110 40V6" stroke="var(--hero-mark)" strokeWidth="1.25" strokeLinecap="round" />
      <path
        d="M110 7h16l-4 5 4 5h-16Z"
        fill="var(--hero-wash)"
        stroke="var(--hero-mark)"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
    </svg>
  ),
};
