// The drawings behind livepeople's own dialogs' headers (liveworkspace/docs/specs/004-index/dialog-hero-header.md):
// each a faint texture, a small piece rising from the bottom right, and a title mark, in the header's own tokens.
// A dialog every app has (Connect File, Export, Checklist) wears the shared art, not one from here.
import {
  HERO_MOTION,
  HERO_PLACE,
  HERO_SVG,
  heroTexture,
  type HeroArt,
} from '@liveworkspace/ui/dialog-hero';
import type { ReactNode } from 'react';

const Mark = ({ children }: { children: ReactNode }) => (
  <g
    fill="none"
    stroke="var(--hero-accent)"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {children}
  </g>
);

const Corner = ({ width, children }: { width: number; children: ReactNode }) => (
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

const Plate = ({ x, y, w }: { x: number; y: number; w: number }) => (
  <rect
    x={x}
    y={y}
    width={w}
    height="40"
    rx="5"
    fill="var(--hero-plate)"
    stroke="var(--hero-line)"
  />
);

const Line = ({ x, y, w, faint = false }: { x: number; y: number; w: number; faint?: boolean }) => (
  <rect
    x={x}
    y={y}
    width={w}
    height="3"
    rx="1.5"
    fill="var(--hero-mark)"
    opacity={faint ? 0.4 : 1}
  />
);

const Ring = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <circle
    cx={x}
    cy={y}
    r={r}
    fill="none"
    stroke="var(--hero-accent)"
    strokeWidth="1.25"
    className={HERO_MOTION.ring}
  />
);

/** Someone's card: their head and shoulders, and what they do. */
export const detailsHeroArt: HeroArt = {
  name: 'person-details',
  glyph: (
    <Mark>
      <rect x="2.5" y="4" width="15" height="12" rx="2.5" />
      <circle cx="7" cy="9" r="1.6" />
      <path d="M4.8 13.2a2.4 2.4 0 0 1 4.4 0M12 8.5h3M12 11.5h2" />
    </Mark>
  ),
  texture: heroTexture('dots', { fade: true }),
  pieces: (
    <Corner width={84}>
      <Plate x={1} y={3} w={82} />
      <Ring x={17} y={18} r={10} />
      <circle cx="17" cy="18" r="8" fill="var(--hero-accent)" />
      <circle cx="17" cy="15.5" r="2.6" fill="var(--hero-plate)" />
      <path d="M11.8 23a5.2 5.2 0 0 1 10.4 0 8 8 0 0 1-10.4 0Z" fill="var(--hero-plate)" />
      <Line x={33} y={11} w={38} />
      <Line x={33} y={18} w={26} faint />
      <Line x={33} y={25} w={32} faint />
    </Corner>
  ),
};

/** Two weeks of a calendar, the next catchup's day ringed. */
export const planHeroArt: HeroArt = {
  name: 'plan-catchup',
  glyph: (
    <Mark>
      <rect x="3" y="4" width="14" height="13" rx="2.5" />
      <path d="M3 8h14M7 2.5v3M13 2.5v3M8 12.5h4" />
    </Mark>
  ),
  texture: heroTexture('grid', { fade: true }),
  pieces: (
    <Corner width={84}>
      <Plate x={1} y={2} w={82} />
      {[0, 1].map((week) =>
        [0, 1, 2, 3, 4].map((day) => {
          const next = week === 1 && day === 3;
          return (
            <circle
              key={`${week}-${day}`}
              cx={12 + day * 15}
              cy={11 + week * 12}
              r={next ? 4.5 : 3}
              fill={next ? 'var(--hero-accent)' : 'var(--hero-mark)'}
              opacity={next ? 1 : 0.35}
            />
          );
        }),
      )}
      <Ring x={57} y={23} r={6.5} />
    </Corner>
  ),
};

/** The timeline: its line, and an entry on it. */
export const recordHeroArt: HeroArt = {
  name: 'person-record',
  glyph: (
    <Mark>
      <path d="M5 2.5v15" />
      <circle cx="5" cy="7" r="1.8" fill="var(--hero-paper)" />
      <circle cx="5" cy="14" r="1.8" fill="var(--hero-paper)" />
      <path d="M10 7h7M10 14h5" />
    </Mark>
  ),
  texture: heroTexture('dots', { fade: true }),
  pieces: (
    <Corner width={88}>
      <path d="M8 0v34" stroke="var(--hero-line)" strokeWidth="2" />
      <Ring x={8} y={15} r={6} />
      <circle cx="8" cy="15" r="4" fill="var(--hero-accent)" />
      <Plate x={20} y={4} w={66} />
      <Line x={28} y={11} w={36} />
      <Line x={28} y={18} w={48} faint />
      <Line x={28} y={25} w={28} faint />
    </Corner>
  ),
};

/** A path through three stops, the last still to reach. */
export const journeyHeroArt: HeroArt = {
  name: 'person-journey',
  glyph: (
    <Mark>
      <circle cx="5" cy="15" r="2" />
      <circle cx="15" cy="5" r="2" />
      <path d="M7 15h6a2.5 2.5 0 0 0 0-5H7.5a2.5 2.5 0 0 1 0-5H13" />
    </Mark>
  ),
  texture: heroTexture('dots', { fade: true }),
  pieces: (
    <Corner width={96}>
      <path
        d="M4 28C22 28 20 12 40 14s20 12 44-6"
        fill="none"
        stroke="var(--hero-line)"
        strokeWidth="2"
        strokeDasharray="3 4"
      />
      <circle cx="8" cy="27" r="4" fill="var(--hero-mark)" />
      <circle cx="42" cy="14" r="4" fill="var(--hero-mark)" />
      <Ring x={84} y={8} r={8} />
      <circle cx="84" cy="8" r="5" fill="var(--hero-accent)" />
    </Corner>
  ),
};

/** A bell over the next catchup's card. */
export const reminderHeroArt: HeroArt = {
  name: 'person-reminder',
  glyph: (
    <Mark>
      <path d="M5.5 8.5a4.5 4.5 0 0 1 9 0c0 4 1.5 5 1.5 5H4s1.5-1 1.5-5ZM8.5 16.5a1.8 1.8 0 0 0 3 0" />
    </Mark>
  ),
  texture: heroTexture('rings'),
  pieces: (
    <Corner width={84}>
      <Plate x={1} y={8} w={66} />
      <Line x={10} y={15} w={34} />
      <Line x={10} y={22} w={24} faint />
      <Ring x={67} y={12} r={11} />
      <circle cx="67" cy="12" r="9" fill="var(--hero-accent)" />
      <path
        d="M63.4 11.2a3.6 3.6 0 0 1 7.2 0c0 3 1.2 3.8 1.2 3.8h-9.6s1.2-.8 1.2-3.8Z"
        fill="var(--hero-plate)"
      />
    </Corner>
  ),
};

/** A stretch of the timeline gathered, and the rating it comes to. */
export const reviewHeroArt: HeroArt = {
  name: 'start-review',
  glyph: (
    <Mark>
      <rect x="4" y="3.5" width="12" height="14" rx="2.5" />
      <path d="M8 2.5h4v2.5H8zM7.3 11.5l1.9 1.9 3.6-4" />
    </Mark>
  ),
  texture: heroTexture('grid', { fade: true }),
  pieces: (
    <Corner width={92}>
      <Plate x={1} y={3} w={90} />
      <Line x={10} y={10} w={44} />
      {[0, 1, 2, 3, 4].map((step) => (
        <rect
          key={step}
          x={10 + step * 15}
          y="19"
          width="12"
          height="5"
          rx="2.5"
          fill={step < 4 ? 'var(--hero-accent)' : 'var(--hero-mark)'}
          opacity={step < 4 ? 1 : 0.3}
          className={step === 3 ? HERO_MOTION.float : undefined}
        />
      ))}
    </Corner>
  ),
};

/** The rating scale's steps, each a little taller. */
export const scaleHeroArt: HeroArt = {
  name: 'rating-scale',
  glyph: (
    <Mark>
      <path d="M4 16.5v-3M8 16.5v-6M12 16.5V8M16 16.5v-13" />
    </Mark>
  ),
  texture: heroTexture('baseline'),
  pieces: (
    <Corner width={76}>
      {[6, 11, 16, 21, 27].map((height, step) => (
        <rect
          key={height}
          x={2 + step * 15}
          y={30 - height}
          width="11"
          height={height + 8}
          rx="3"
          fill={step === 3 ? 'var(--hero-accent)' : 'var(--hero-mark)'}
          opacity={step === 3 ? 1 : 0.35}
          className={step === 3 ? HERO_MOTION.float : undefined}
        />
      ))}
    </Corner>
  ),
};

/** A letter half out of its envelope: only what was agreed goes in it. */
export const summaryHeroArt: HeroArt = {
  name: 'catchup-summary',
  glyph: (
    <Mark>
      <rect x="2.5" y="4.5" width="15" height="11" rx="2.5" />
      <path d="m3.5 6.5 6.5 5 6.5-5" />
    </Mark>
  ),
  texture: heroTexture('dots', { fade: true }),
  pieces: (
    <Corner width={72}>
      <g className={HERO_MOTION.float}>
        <Plate x={12} y={1} w={48} />
        <Line x={19} y={7} w={26} />
        <Line x={19} y={13} w={18} faint />
      </g>
      <path
        d="M2 14l34 16 34-16v24H2Z"
        fill="var(--hero-wash)"
        stroke="var(--hero-accent)"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
    </Corner>
  ),
};

/** A new file beside theirs. */
export const createFileHeroArt: HeroArt = {
  name: 'person-new-file',
  glyph: (
    <Mark>
      <path d="M5 2.5h6.5L15.5 6.5v11H5zM11.5 2.5V6.5h4M10.2 9.5v5M7.7 12h5" />
    </Mark>
  ),
  texture: heroTexture('dots', { fade: true }),
  pieces: (
    <Corner width={80}>
      <Plate x={1} y={8} w={30} />
      <Line x={8} y={15} w={16} />
      <Line x={8} y={22} w={11} faint />
      <path
        d="M35 18h10"
        stroke="var(--hero-mark)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeDasharray="2.5 3"
      />
      <rect
        x="49"
        y="3"
        width="28"
        height="40"
        rx="5"
        fill="var(--hero-plate)"
        stroke="var(--hero-accent)"
        strokeWidth="1.5"
      />
      <Ring x={63} y={17} r={9} />
      <path
        d="M63 12v10M58 17h10"
        stroke="var(--hero-accent)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </Corner>
  ),
};

/** Colour swatches over a dotted page. */
export const styleHeroArt: HeroArt = {
  name: 'person-style',
  glyph: (
    <Mark>
      <rect x="3" y="3" width="6" height="6" rx="1.8" />
      <rect x="11" y="3" width="6" height="6" rx="1.8" fill="var(--hero-accent)" />
      <rect x="3" y="11" width="6" height="6" rx="1.8" />
      <rect x="11" y="11" width="6" height="6" rx="1.8" />
    </Mark>
  ),
  texture: heroTexture('dots'),
  pieces: (
    <Corner width={78}>
      {[0, 1, 2].map((swatch) => (
        <rect
          key={swatch}
          x={3 + swatch * 25}
          y={swatch === 1 ? 5 : 11}
          width="21"
          height="32"
          rx="5"
          fill={swatch === 1 ? 'var(--hero-accent)' : 'var(--hero-wash)'}
          stroke={swatch === 1 ? 'none' : 'var(--hero-line)'}
          className={swatch === 1 ? HERO_MOTION.float : undefined}
        />
      ))}
    </Corner>
  ),
};
