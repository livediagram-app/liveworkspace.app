// Each kit's motif (liveworkspace/docs/specs/010-site/site.md "Start a Project", "The kits' pictures"): the one
// thing that says what the project is at a glance, drawn in a 48 by 48 box and set on the picture's medallion. They
// draw in the kit's hue (`--kp` its strong step, `--ka` its accent, `--kl` its pale tint, kit-art.css), on the paper
// (`fill-white`, which work-art.css turns for dark). Gold and the cursor's ink keep their colour in both appearances.

import type { ReactNode } from 'react';

export const MOTIFS = [
  'code',
  'rocket',
  'bulb',
  'globe',
  'shop',
  'calendar',
  'nib',
  'briefcase',
  'mortarboard',
  'trophy',
  'book',
  'person-plus',
] as const;
export type Motif = (typeof MOTIFS)[number];

const P = 'var(--kp)';
const A = 'var(--ka)';
const L = 'var(--kl)';
const GOLD = '#f59e0b';
const GOLD_LIGHT = '#fcd34d';
const ROUND = { strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const DRAW: Record<Motif, () => ReactNode> = {
  // Software Project: code brackets round a slash.
  code: () => (
    <g fill="none" strokeWidth={4.5} {...ROUND}>
      <path d="M17 14 L7 24 L17 34" stroke={P} />
      <path d="M31 14 L41 24 L31 34" stroke={P} />
      <path d="M27.5 10 L20.5 38" stroke={A} />
    </g>
  ),
  // Product Launch: a rocket lifting off on its flame.
  rocket: () => (
    <g>
      <path d="M20 34 Q24 47 28 34 Z" fill={GOLD} />
      <path d="M21.5 34 Q24 42 26.5 34 Z" fill={GOLD_LIGHT} />
      <path d="M17 25 L10 34 L10.5 37 L17.5 33 Z" fill={A} />
      <path d="M31 25 L38 34 L37.5 37 L30.5 33 Z" fill={A} />
      <path d="M24 4 C32 10 34.5 21 31.5 34 H16.5 C13.5 21 16 10 24 4 Z" fill={P} />
      <circle cx={24} cy={19} r={4.5} className="fill-white" stroke={A} strokeWidth={2} />
    </g>
  ),
  // Team Workshop: a lit idea.
  bulb: () => (
    <g>
      <g stroke={A} strokeWidth={3} {...ROUND}>
        <path d="M24 2.5 V6" />
        <path d="M8.5 9 L11 11.5" />
        <path d="M39.5 9 L37 11.5" />
        <path d="M3 22 H6.5" />
        <path d="M45 22 H41.5" />
      </g>
      <path
        d="M24 9 A12 12 0 0 1 31 30.5 V33 H17 V30.5 A12 12 0 0 1 24 9 Z"
        fill={L}
        stroke={P}
        strokeWidth={2.5}
      />
      <path
        d="M20 25 Q20 19 24 19 Q28 19 28 25"
        fill="none"
        stroke={P}
        strokeWidth={2}
        {...ROUND}
      />
      <rect x={17.5} y={35} width={13} height={3.5} rx={1.75} className="fill-slate-400" />
      <rect x={19.5} y={40} width={9} height={3.5} rx={1.75} className="fill-slate-400" />
    </g>
  ),
  // Website Build: the web, and a cursor building on it.
  globe: () => (
    <g>
      <circle cx={22} cy={22} r={16} fill={L} stroke={P} strokeWidth={3} />
      <ellipse cx={22} cy={22} rx={7} ry={16} fill="none" stroke={P} strokeWidth={2.2} />
      <path d="M6 22 H38 M9 13.5 H35 M9 30.5 H35" stroke={P} strokeWidth={2.2} />
      <path
        d="M29 26 L44 32.5 L37 34.5 L34 41.5 Z"
        className="help-art-as-drawn"
        fill="#0f172a"
        stroke="#ffffff"
        strokeWidth={2}
        strokeLinejoin="round"
      />
    </g>
  ),
  // Business Launch: a shopfront under its striped awning.
  shop: () => (
    <g>
      <rect
        x={9}
        y={20}
        width={30}
        height={22}
        rx={2}
        className="fill-white"
        stroke={P}
        strokeWidth={2.5}
      />
      <rect x={20.5} y={28} width={7} height={14} rx={1} fill={P} />
      <rect x={12.5} y={26} width={5} height={6} rx={1} fill={L} />
      <rect x={30.5} y={26} width={5} height={6} rx={1} fill={L} />
      <path d="M8 8 H40 L44 18 H4 Z" fill={P} />
      {[1, 3].map((i) => (
        <path
          key={i}
          d={`M${8 + 8 * i} 8 H${16 + 8 * i} L${14 + 10 * i} 18 H${4 + 10 * i} Z`}
          fill={A}
        />
      ))}
      {[0, 1, 2, 3].map((i) => (
        <path key={i} d={`M${4 + 10 * i} 18 A5 5 0 0 0 ${14 + 10 * i} 18 Z`} fill={i % 2 ? A : P} />
      ))}
    </g>
  ),
  // Event: the day, ringed on a calendar.
  calendar: () => (
    <g>
      <rect
        x={7}
        y={9}
        width={34}
        height={33}
        rx={5}
        className="fill-white"
        stroke={P}
        strokeWidth={2.5}
      />
      <path d="M7 14 A5 5 0 0 1 12 9 H36 A5 5 0 0 1 41 14 V19 H7 Z" fill={P} />
      <rect x={14} y={4} width={4} height={9} rx={2} className="fill-slate-500" />
      <rect x={30} y={4} width={4} height={9} rx={2} className="fill-slate-500" />
      <text
        x={24}
        y={37.5}
        textAnchor="middle"
        fontSize={16}
        fontWeight={800}
        fontFamily="ui-sans-serif, system-ui, sans-serif"
        fill={P}
      >
        14
      </text>
    </g>
  ),
  // Freelance Portfolio: a designer's pen drawing its curve.
  nib: () => (
    <g>
      <path d="M4 41 Q24 26 44 41" fill="none" stroke={A} strokeWidth={2.2} />
      <rect
        x={1.5}
        y={38.5}
        width={5}
        height={5}
        rx={1}
        className="fill-white"
        stroke={A}
        strokeWidth={1.6}
      />
      <rect
        x={41.5}
        y={38.5}
        width={5}
        height={5}
        rx={1}
        className="fill-white"
        stroke={A}
        strokeWidth={1.6}
      />
      <path d="M24 33 L14 18 L19 6 H29 L34 18 Z" fill={P} />
      <path d="M24 22 V33" stroke="#ffffff" strokeWidth={1.6} className="help-art-as-drawn" />
      <circle cx={24} cy={20} r={2.8} className="fill-white" />
    </g>
  ),
  // Job Search: a briefcase, ready for the interview.
  briefcase: () => (
    <g>
      <path
        d="M17.5 15 V11 A3 3 0 0 1 20.5 8 H27.5 A3 3 0 0 1 30.5 11 V15"
        fill="none"
        stroke={P}
        strokeWidth={3}
      />
      <rect x={5} y={15} width={38} height={26} rx={4.5} fill={P} />
      <path d="M5 26 H43" stroke={A} strokeWidth={3} />
      <rect x={20} y={22.5} width={8} height={7} rx={1.5} className="fill-white" />
    </g>
  ),
  // Course: a mortarboard and its tassel.
  mortarboard: () => (
    <g>
      <path d="M13 24 V33 Q24 40 35 33 V24 L24 29 Z" fill={A} />
      <path d="M24 9 L46 19 L24 29 L2 19 Z" fill={P} />
      <path d="M24 19 L39 23 V33" fill="none" stroke={GOLD} strokeWidth={2.2} {...ROUND} />
      <circle cx={24} cy={19} r={2.2} fill={GOLD} />
      <path d="M36.5 33 H41.5 L40 39 H38 Z" fill={GOLD} />
    </g>
  ),
  // Club or Community: the club's trophy, on its plinth.
  trophy: () => (
    <g>
      <path d="M14 11 H8 V15 A7 7 0 0 0 15 22" fill="none" stroke={GOLD} strokeWidth={3} />
      <path d="M34 11 H40 V15 A7 7 0 0 1 33 22" fill="none" stroke={GOLD} strokeWidth={3} />
      <path d="M13 7 H35 V17 A11 11 0 0 1 13 17 Z" fill={GOLD} />
      <path
        d="M24 10.5 L25.6 13.8 L29.2 14.2 L26.5 16.6 L27.3 20.1 L24 18.3 L20.7 20.1 L21.5 16.6 L18.8 14.2 L22.4 13.8 Z"
        fill={GOLD_LIGHT}
      />
      <rect x={21.5} y={27} width={5} height={6} fill={GOLD} />
      <rect x={14} y={33} width={20} height={9} rx={2} fill={P} />
      <rect x={18.5} y={36.5} width={11} height={2.5} rx={1.25} fill={A} />
    </g>
  ),
  // Study Project: an open book with its bookmark.
  book: () => (
    <g>
      <path
        d="M24 13 Q15 7 4 10 V37 Q15 34 24 40 Z"
        className="fill-white"
        stroke={P}
        strokeWidth={2.5}
        strokeLinejoin="round"
      />
      <path
        d="M24 13 Q33 7 44 10 V37 Q33 34 24 40 Z"
        className="fill-white"
        stroke={P}
        strokeWidth={2.5}
        strokeLinejoin="round"
      />
      <g stroke={A} strokeWidth={2} {...ROUND}>
        <path d="M9 17 Q14 15.5 19 17.5" />
        <path d="M9 23 Q14 21.5 19 23.5" />
        <path d="M9 29 Q14 27.5 19 29.5" />
        <path d="M29 23.5 Q34 21.5 39 23" />
        <path d="M29 29.5 Q34 27.5 39 29" />
      </g>
      <path d="M30 9.5 H37 V21 L33.5 18 L30 21 Z" fill={P} />
    </g>
  ),
  // Hiring: a new person joining the team.
  'person-plus': () => (
    <g>
      <circle cx={19} cy={15} r={8} fill={P} />
      <path d="M4 41 Q4 26 19 26 Q34 26 34 41 Z" fill={P} />
      <circle cx={36} cy={33} r={9} fill={A} className="stroke-white" strokeWidth={2.5} />
      <path
        d="M36 28.5 V37.5 M31.5 33 H40.5"
        stroke="#ffffff"
        strokeWidth={2.6}
        strokeLinecap="round"
        className="help-art-as-drawn"
      />
    </g>
  ),
};

/** A motif drawn at `size` with its centre at (cx, cy). */
export function MotifGlyph({
  motif,
  cx,
  cy,
  size,
}: {
  motif: Motif;
  cx: number;
  cy: number;
  size: number;
}) {
  const Draw = DRAW[motif];
  const k = size / 48;
  return (
    <g data-motif={motif} transform={`translate(${cx - size / 2} ${cy - size / 2}) scale(${k})`}>
      <Draw />
    </g>
  );
}
