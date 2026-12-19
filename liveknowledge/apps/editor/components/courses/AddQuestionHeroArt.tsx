// Add a Question's hero art: a hand of question cards, the accent's plus lifted in front.
import {
  HERO_MOTION,
  HERO_PLACE,
  HERO_SVG,
  heroTexture,
  type HeroArt,
} from '@liveworkspace/ui/dialog-hero';

const STROKE = {
  fill: 'none',
  stroke: 'var(--hero-mark)',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

/** The hero: a hand of question cards under a mortarboard, the accent's plus lifted in front. */
export const courseQuestionHeroArt: HeroArt = {
  name: 'add-course-question',
  glyph: (
    <g
      fill="none"
      stroke="var(--hero-accent)"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.6"
    >
      <path d="M10 3.5 2.5 7.25 10 11l7.5-3.75Z" />
      <path d="M5.5 8.75v3.5c0 1.25 2 2.5 4.5 2.5s4.5-1.25 4.5-2.5v-3.5" />
      <path d="M17.5 7.25v4.5" />
    </g>
  ),
  texture: heroTexture('dots', { fade: true }),
  pieces: (
    <svg {...HERO_SVG} width="176" height="68" viewBox="0 0 176 68" className={HERO_PLACE.centre}>
      <path
        d="M16 60C56 66 122 66 160 56"
        fill="none"
        stroke="var(--hero-line)"
        strokeWidth="1.25"
        strokeDasharray="3 4"
        strokeLinecap="round"
      />
      {[
        {
          x: 24,
          turn: -10,
          mark: (
            <>
              <circle cx="0" cy="0" r="6" {...STROKE} />
              <circle cx="0" cy="0" r="2.5" fill="var(--hero-mark)" />
            </>
          ),
        },
        { x: 64, turn: -4, mark: <path d="M-6 -3h12M-6 1h8M-6 5h10" {...STROKE} /> },
        {
          x: 104,
          turn: 4,
          mark: <path d="M-5 -4h3M-5 4h3M2 -4h3M2 4h3M-2 -4C0 -4 0 4 2 4" {...STROKE} />,
        },
        { x: 144, turn: 10, mark: <path d="M-6 3C-3 -5 -1 7 2 -1S5 1 6 -3" {...STROKE} /> },
      ].map(({ x, turn, mark }) => (
        <g key={x} transform={`translate(${x} 34) rotate(${turn})`}>
          <rect
            x="-15"
            y="-15"
            width="30"
            height="30"
            rx="8"
            fill="var(--hero-plate)"
            stroke="var(--hero-line)"
          />
          {mark}
        </g>
      ))}
      <circle
        cx="84"
        cy="16"
        r="9"
        fill="none"
        stroke="var(--hero-accent)"
        strokeWidth="1.5"
        className={HERO_MOTION.ring}
      />
      <circle cx="84" cy="16" r="9" fill="var(--hero-accent)" />
      <path
        d="M84 11.5v9M79.5 16h9"
        stroke="var(--hero-plate)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  ),
  centre: true,
};
