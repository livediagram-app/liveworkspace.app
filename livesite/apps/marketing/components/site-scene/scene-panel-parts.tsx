// What the editor panels drawn for the marketing scenes share: a right panel's title, the section heading, the
// connected apps' marks, the tick and the segmented switch. Each panel is drawn in its own coordinates, LANE.w wide.

import type { ReactNode } from 'react';
import { at, FAINT, INK, LANE, MUTED } from './scene-chrome';

export const W = LANE.w;

/** A right panel's title, under the corner card's row; its contents below. */
export function Body({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <g>
      <text x={16} y={30} fontSize={13.5} fontWeight={650} className={INK}>
        {title}
      </text>
      {children}
    </g>
  );
}

// Each connected app's colour, for the small mark a connected route or section carries.
export const APP_COLOUR = {
  livedocuments: '#d97706',
  liveknowledge: '#65a30d',
  liveplanner: '#7c3aed',
  livedesign: '#e11d48',
} as const;
export type ConnectedApp = keyof typeof APP_COLOUR;

export function AppDot({ x, y, app }: { x: number; y: number; app: ConnectedApp }) {
  return <rect x={x} y={y} width={10} height={10} rx={3} fill={APP_COLOUR[app]} />;
}

export function Tick({ x, y, delay }: { x: number; y: number; delay?: number }) {
  return (
    <g
      className={delay === undefined ? undefined : 'ss-a ss-pop'}
      style={delay === undefined ? undefined : at(delay)}
    >
      <circle cx={x} cy={y} r={8} fill="#059669" />
      <path
        d={`M${x - 3.5} ${y} l2.4 2.6 l4.6 -5`}
        stroke="#ffffff"
        strokeWidth={1.8}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

export function Heading({ y, label }: { y: number; label: string }) {
  return (
    <text x={16} y={y} fontSize={10.5} fontWeight={650} letterSpacing={0.6} className={MUTED}>
      {label.toUpperCase()}
    </text>
  );
}

export function Segmented({
  y,
  options,
  on,
  delay,
  dot,
}: {
  y: number;
  options: string[];
  on: number;
  delay?: number;
  /** A dot on the option holding overrides, popping in at `delay`. */
  dot?: { at: number; delay: number };
}) {
  const w = (W - 32) / options.length;
  return (
    <g transform={`translate(16 ${y})`}>
      <rect width={W - 32} height={26} rx={8} className={FAINT} />
      <rect
        x={on * w + 2}
        y={2}
        width={w - 4}
        height={22}
        rx={6}
        className={`fill-white dark:fill-slate-700 ${delay === undefined ? '' : 'ss-a ss-pop'}`}
        style={delay === undefined ? undefined : at(delay)}
      />
      {options.map((o, i) => (
        <text
          key={o}
          x={i * w + w / 2}
          y={17}
          fontSize={11}
          fontWeight={i === on ? 650 : 500}
          textAnchor="middle"
          className={i === on ? INK : MUTED}
        >
          {o}
        </text>
      ))}
      {dot ? (
        <circle
          cx={dot.at * w + w / 2 + 24}
          cy={9}
          r={3}
          className="ss-a ss-pop fill-brand-500"
          style={at(dot.delay)}
        />
      ) : null}
    </g>
  );
}
