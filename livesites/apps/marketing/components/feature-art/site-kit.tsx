// What livesites's own card art shares (site-builder.tsx, theme-studio.tsx, sections.tsx, connected.tsx,
// publishing.tsx): a small frame of an example site, a chip, a tick and the connected apps' marks. Every card is
// drawn on the 300 by 96 stage of the shared Frame, finished at rest, its accents only in motion (fa-e-* in
// @liveworkspace/marketing-site css/feature-art/pages.css).

import type { ReactNode } from 'react';
import { sitePage } from '../site-mock/SiteFrame';
import {
  BAKERY,
  BREAKPOINT_WIDTH,
  type Breakpoint,
  type ExampleSite,
  type SiteTheme,
} from '../site-mock/sites';

export const CHROME = 'fill-white stroke-slate-200 dark:fill-slate-900 dark:stroke-slate-700';
export const TEXT = 'fill-slate-700 dark:fill-slate-200';
export const SOFT = 'fill-slate-500 dark:fill-slate-400';
export const WELL = 'fill-slate-100 dark:fill-slate-800';
export const CYAN = '#0891b2';
export const CYAN_TEXT = 'fill-brand-700 dark:fill-brand-300';
export const GREEN = '#059669';
export const RED = '#dc2626';

export const APP = {
  livedocuments: '#d97706',
  liveknowledge: '#65a30d',
  liveplanner: '#7c3aed',
  livedesign: '#e11d48',
} as const;

/** One example site's page at `bp`, `w` wide, its top `h` tall, with a hairline round it. */
export function MiniSite({
  x,
  y,
  w,
  h,
  bp = 'desktop',
  site = BAKERY,
  theme,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  bp?: Breakpoint;
  site?: ExampleSite;
  theme?: SiteTheme;
}) {
  const W = BREAKPOINT_WIDTH[bp];
  const crop = (h / w) * W;
  return (
    <g>
      <svg
        x={x}
        y={y}
        width={w}
        height={h}
        viewBox={`0 0 ${W} ${crop}`}
        preserveAspectRatio="xMidYMin slice"
      >
        {sitePage(site, bp, theme).body}
      </svg>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={2}
        fill="none"
        className="stroke-slate-300 dark:stroke-slate-600"
        strokeWidth={0.6}
      />
    </g>
  );
}

export function Chip({
  x,
  y,
  w,
  label,
  className = WELL,
  textClassName = TEXT,
  children,
}: {
  x: number;
  y: number;
  w: number;
  label: string;
  className?: string;
  textClassName?: string;
  children?: ReactNode;
}) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={12} rx={6} className={className} />
      <text
        x={x + w / 2}
        y={y + 8.4}
        fontSize={6}
        fontWeight={600}
        textAnchor="middle"
        className={textClassName}
      >
        {label}
      </text>
      {children}
    </g>
  );
}

export function Tick({
  x,
  y,
  r = 4.5,
  colour = GREEN,
}: {
  x: number;
  y: number;
  r?: number;
  colour?: string;
}) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={colour} />
      <path
        d={`M${x - r * 0.45} ${y} l${r * 0.32} ${r * 0.36} l${r * 0.6} ${-r * 0.66}`}
        stroke="#ffffff"
        strokeWidth={r * 0.26}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

export function AppMark({
  x,
  y,
  app,
  size = 8,
}: {
  x: number;
  y: number;
  app: keyof typeof APP;
  size?: number;
}) {
  return <rect x={x} y={y} width={size} height={size} rx={size * 0.28} fill={APP[app]} />;
}

/** An arrow from one side of a card to the other, the way work moves between apps. */
export function Flow({ x1, x2, y }: { x1: number; x2: number; y: number }) {
  return (
    <g
      className="stroke-slate-400 dark:stroke-slate-500"
      fill="none"
      strokeWidth={1}
      strokeLinecap="round"
    >
      <path d={`M${x1} ${y} H${x2}`} strokeDasharray="2.5 2" />
      <path d={`M${x2 - 3} ${y - 3} L${x2} ${y} L${x2 - 3} ${y + 3}`} />
    </g>
  );
}
