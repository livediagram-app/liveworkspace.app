// The new tab's own backdrop (extension.md "New tab"): liveworkspace as one place. A thread for each app in its own
// colour, rise out of the calm left (where the words sit), each carrying a small piece of its app's work (a flowchart,
// a board, a page, shapes, a table of people, a page tree, a website, someone’s timeline) along the open strip under the box, then sweep up and away
// behind What you can make, crossing as they go. Static SVG in the apps' ramps (@liveworkspace/brand): no motion,
// nothing fetched, hidden from screen readers.
import { BRAND_APPS } from '@liveworkspace/brand';
import { useId, type ReactNode } from 'react';
import type { AppName } from '../shared/apps';

const W = 1440;
const H = 440;

// Each thread rises from below the band's left, levels out where it carries its app's piece of work (in the open strip
// under the box, so nothing covers it), then sweeps up and away behind What you can make, leaving at its own height.
// The pieces stand in a loose row, alternately higher and lower, so the threads cross between them.
type Thread = { app: AppName; x: number; y: number; exit: number };

const THREADS: readonly Thread[] = [
  { app: 'livediagram', x: 500, y: 376, exit: 60 },
  { app: 'liveplanner', x: 565, y: 396, exit: 140 },
  { app: 'livedocuments', x: 630, y: 372, exit: 220 },
  { app: 'livedesign', x: 695, y: 394, exit: 300 },
  { app: 'livehuddle', x: 760, y: 374, exit: 380 },
  { app: 'liveknowledge', x: 825, y: 398, exit: 20 },
  { app: 'livesites', x: 890, y: 376, exit: 180 },
  { app: 'livepeople', x: 955, y: 396, exit: 260 },
];

const START = { x: 180, y: 520 };
const END_X = W + 40;

/** Two curves meeting level at the piece, so the thread runs smooth through it. */
function pathOf(t: Thread) {
  const inX = START.x + (t.x - START.x) * 0.55;
  const outX = t.x + (END_X - t.x) * 0.45;
  return `M${START.x} ${START.y} C${inX} ${START.y} ${t.x - 90} ${t.y} ${t.x} ${t.y} C${t.x + 90} ${t.y} ${outX} ${t.exit} ${END_X} ${t.exit}`;
}

/** Each app's piece of work, drawn round (0,0) on a 56 by 40 paper, in its ramp. */
function Work({ app, c }: { app: AppName; c: Record<number, string> }): ReactNode {
  if (app === 'livediagram')
    return (
      <>
        <rect x="-20" y="-12" width="16" height="9" rx="2.5" fill={c[400]} />
        <rect x="4" y="3" width="16" height="9" rx="2.5" fill={c[300]} />
        <path d="M-4 -7.5 H0 V7.5 H4" stroke={c[500]} strokeWidth="1.5" fill="none" />
      </>
    );
  if (app === 'liveplanner')
    return (
      <>
        {[-19, -5, 9].map((x, i) => (
          <g key={x}>
            <rect x={x} y="-12" width="11" height="24" rx="2.5" fill={c[100]} />
            <rect
              x={x + 1.5}
              y={-10 + i * 3}
              width="8"
              height="5"
              rx="1.5"
              fill={c[400 + i * 100]}
            />
          </g>
        ))}
      </>
    );
  if (app === 'livedocuments')
    return (
      <>
        <rect x="-19" y="-12" width="38" height="5" rx="1.5" fill={c[500]} />
        {[-3, 3, 9].map((y, i) => (
          <rect
            key={y}
            x="-19"
            y={y}
            width={i === 2 ? 22 : 38}
            height="2.5"
            rx="1.25"
            fill={c[200]}
          />
        ))}
      </>
    );
  if (app === 'livedesign')
    return (
      <>
        <circle cx="-9" cy="0" r="9" fill={c[400]} />
        <rect
          x="2"
          y="-9"
          width="16"
          height="16"
          rx="2"
          fill={c[300]}
          transform="rotate(12 10 -1)"
        />
        <rect
          x="-19"
          y="-10"
          width="20"
          height="20"
          fill="none"
          stroke={c[600]}
          strokeDasharray="2 2"
        />
      </>
    );
  if (app === 'livehuddle')
    return (
      <>
        <circle cx="0" cy="0" r="7" fill={c[100]} stroke={c[300]} />
        {[0, 72, 144, 216, 288].map((a, i) => (
          <circle
            key={a}
            cx={Math.cos((a * Math.PI) / 180) * 13}
            cy={Math.sin((a * Math.PI) / 180) * 11}
            r="3.5"
            fill={i === 0 ? c[600] : c[400]}
          />
        ))}
      </>
    );
  if (app === 'livepeople')
    return (
      <>
        <path d="M-12 -11 V11" stroke={c[300]} strokeWidth="1.5" />
        {[-9, 0, 9].map((y, i) => (
          <g key={y}>
            <circle cx="-12" cy={y} r="3" fill={c[i === 1 ? 300 : 500]} />
            <rect
              x="-5"
              y={y - 2.5}
              width={i === 1 ? 15 : 22}
              height="5"
              rx="2.5"
              fill={c[i === 1 ? 200 : 300]}
            />
          </g>
        ))}
      </>
    );
  if (app === 'livesites')
    return (
      <>
        <rect x="-19" y="-12" width="38" height="24" rx="2.5" fill={c[100]} />
        <path
          d="M-19 -9.5 a2.5 2.5 0 0 1 2.5 -2.5 h33 a2.5 2.5 0 0 1 2.5 2.5 v2.5 h-38 z"
          fill={c[500]}
        />
        <rect x="-15" y="-3" width="18" height="3" rx="1.5" fill={c[400]} />
        <rect x="-15" y="3" width="12" height="2.5" rx="1.25" fill={c[300]} />
        <rect x="7" y="-3" width="8" height="11" rx="1.5" fill={c[300]} />
      </>
    );
  return (
    <>
      <rect x="-17" y="-12" width="12" height="7" rx="1.5" fill={c[500]} />
      <path d="M-11 -5 V8 M-11 1 H2 M-11 8 H2" stroke={c[300]} strokeWidth="1.5" fill="none" />
      <rect x="2" y="-2" width="14" height="6" rx="1.5" fill={c[300]} />
      <rect x="2" y="5" width="14" height="6" rx="1.5" fill={c[200]} />
    </>
  );
}

export function WorkspaceBackdrop() {
  const id = useId().replace(/:/g, '');
  return (
    <div
      aria-hidden="true"
      data-hero-backdrop="workspace"
      className="pointer-events-none absolute inset-0 bg-[#fbfcfe] dark:bg-slate-900"
    >
      {/* A fine dot grid, the Explorer's All Apps dots in neutral ink, under everything. */}
      <div className="absolute inset-0 bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] bg-[length:22px_22px] dark:bg-[radial-gradient(#1e293b_1px,transparent_1px)]" />
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMaxYMid slice"
        className="absolute inset-0 size-full"
      >
        <defs>
          {/* The threads rise from nothing on the left, so the words there stay calm. */}
          <linearGradient id={`${id}-fade`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0.12" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.36" stopColor="#fff" stopOpacity="1" />
          </linearGradient>
          <mask id={`${id}-mask`}>
            <rect width={W} height={H} fill={`url(#${id}-fade)`} />
          </mask>
          <filter id={`${id}-lift`} x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow dx="0" dy="6" stdDeviation="7" floodColor="#0f172a" floodOpacity="0.14" />
          </filter>
        </defs>
        <g mask={`url(#${id}-mask)`} fill="none" strokeLinecap="round">
          {THREADS.map((t) => (
            <g key={t.app}>
              {/* A soft halo, then the thread itself. */}
              <path
                d={pathOf(t)}
                stroke={BRAND_APPS[t.app].ramp[300]}
                strokeWidth="10"
                className="opacity-25 dark:opacity-15"
              />
              <path
                d={pathOf(t)}
                stroke={BRAND_APPS[t.app].ramp[500]}
                strokeWidth="2"
                className="opacity-80 dark:opacity-70"
              />
            </g>
          ))}
        </g>
        {/* The pieces only where the band is wide enough that they sit clear of the box and the tiles. */}
        <g className="hidden @[64rem]:inline">
          {THREADS.map((t) => {
            const c = BRAND_APPS[t.app].ramp;
            return (
              <g key={t.app} transform={`translate(${t.x} ${t.y})`}>
                <circle r="5" fill={c[500]} className="opacity-90" />
                <g transform="translate(0 -38)" filter={`url(#${id}-lift)`}>
                  <path d="M0 20 V32" stroke={c[400]} strokeWidth="1.5" />
                  <rect
                    x="-28"
                    y="-20"
                    width="56"
                    height="40"
                    rx="9"
                    className="fill-white stroke-slate-200 dark:fill-slate-800 dark:stroke-slate-700"
                  />
                  <Work app={t.app} c={c} />
                </g>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
