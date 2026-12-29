// A kit's picture (liveworkspace/docs/specs/010-site/site.md "Start a Project"): a small first look at each part, in
// its app's colours, fanned out over a wash of those colours. Each look is what the app's file opens to: a board,
// boxes and arrows, a page, a wireframe, a room, a published site. Decorative: the card reads its parts out in words.
import type { CSSProperties, ReactNode } from 'react';
import type { App, Kit } from '@liveworkspace/index-client';
import { BRAND_APPS } from '@liveworkspace/brand';

// The app's colour (its 600 on light, its lockup accent on dark) and its wash (its 100 on light, the accent faint
// over slate-900 on dark), as custom properties the drawing reads, so one SVG serves both schemes.
function inks(app: App): CSSProperties {
  const { ramp, lockup } = BRAND_APPS[app];
  return {
    '--kit-a': ramp[600],
    '--kit-a-dark': lockup.dark.accent,
    '--kit-t': ramp[100],
    '--kit-t-dark': `color-mix(in srgb, ${lockup.dark.accent} 16%, #0f172a)`,
  } as CSSProperties;
}

const INK =
  '[--a:var(--kit-a)] [--t:var(--kit-t)] dark:[--a:var(--kit-a-dark)] dark:[--t:var(--kit-t-dark)]';
const PAPER = 'fill-white dark:fill-slate-900';
const RULE = 'fill-slate-300 dark:fill-slate-700';

function Board() {
  return [12, 60, 108].map((x, column) => (
    <g key={x}>
      <rect x={x} y={12} width={40} height={5} rx={2.5} fill="var(--a)" opacity={0.7} />
      {[0, 1, 2].slice(0, 3 - (column % 2)).map((row) => (
        <g key={row}>
          <rect x={x} y={23 + row * 22} width={40} height={18} rx={4} className={PAPER} />
          <rect
            x={x + 5}
            y={29 + row * 22}
            width={18 + ((column + row) % 3) * 6}
            height={3}
            rx={1.5}
            className={RULE}
          />
          <rect x={x + 5} y={35 + row * 22} width={10} height={2.5} rx={1.25} fill="var(--a)" />
        </g>
      ))}
    </g>
  ));
}

function Drawing() {
  return (
    <>
      <path
        d="M60 30H100M80 42V60M38 42L66 64M122 42L94 64"
        stroke="var(--a)"
        strokeWidth={2}
        fill="none"
      />
      {[16, 100].map((x) => (
        <g key={x}>
          <rect
            x={x}
            y={18}
            width={44}
            height={24}
            rx={5}
            className={PAPER}
            stroke="var(--a)"
            strokeWidth={1.5}
          />
          <rect x={x + 10} y={28} width={24} height={3} rx={1.5} className={RULE} />
        </g>
      ))}
      <rect x={58} y={60} width={44} height={26} rx={13} fill="var(--a)" />
    </>
  );
}

function Page() {
  return (
    <>
      <rect x={34} y={10} width={92} height={90} rx={5} className={PAPER} />
      <rect x={44} y={22} width={54} height={7} rx={3.5} fill="var(--a)" />
      {[38, 46, 54, 62, 70, 78].map((y, line) => (
        <rect
          key={y}
          x={44}
          y={y}
          width={line === 3 ? 40 : 72}
          height={3}
          rx={1.5}
          className={RULE}
        />
      ))}
    </>
  );
}

function Wireframe() {
  return (
    <>
      <rect x={14} y={12} width={132} height={80} rx={6} className={PAPER} />
      <circle cx={22} cy={19} r={2} className={RULE} />
      <circle cx={29} cy={19} r={2} className={RULE} />
      <rect x={22} y={28} width={116} height={26} rx={4} fill="var(--a)" opacity={0.85} />
      {[22, 62, 102].map((x) => (
        <rect
          key={x}
          x={x}
          y={60}
          width={36}
          height={24}
          rx={3}
          fill="none"
          className="stroke-slate-300 dark:stroke-slate-700"
          strokeDasharray="3 3"
        />
      ))}
    </>
  );
}

const SEATS: readonly (readonly [number, number])[] = [
  [44, 30],
  [80, 28],
  [116, 30],
  [44, 72],
  [116, 72],
  [80, 76],
];

function Room() {
  return (
    <>
      <rect x={14} y={12} width={132} height={78} rx={8} className={PAPER} />
      <rect x={52} y={38} width={56} height={26} rx={6} fill="var(--a)" opacity={0.22} />
      {SEATS.map(([cx, cy], seat) =>
        seat < 3 ? (
          <circle key={seat} cx={cx} cy={cy} r={7} fill="var(--a)" />
        ) : (
          <circle key={seat} cx={cx} cy={cy} r={7} className={RULE} />
        ),
      )}
    </>
  );
}

// A site as published, in a browser: its address bar, its menu, a hero and a row of finished cards, where livedesign's
// wireframe is still dashed boxes.
function Site() {
  return (
    <>
      <rect x={14} y={12} width={132} height={80} rx={6} className={PAPER} />
      <rect x={40} y={16} width={80} height={6} rx={3} className={RULE} />
      <rect x={22} y={28} width={20} height={4} rx={2} fill="var(--a)" />
      {[98, 112, 126].map((x) => (
        <rect key={x} x={x} y={28.5} width={10} height={3} rx={1.5} className={RULE} />
      ))}
      <rect x={22} y={37} width={116} height={20} rx={4} fill="var(--a)" opacity={0.85} />
      <rect x={30} y={43} width={44} height={4} rx={2} className={PAPER} />
      {[22, 62, 102].map((x) => (
        <g key={x}>
          <rect x={x} y={62} width={36} height={22} rx={3} fill="var(--a)" opacity={0.18} />
          <rect x={x + 5} y={76} width={18} height={3} rx={1.5} fill="var(--a)" />
        </g>
      ))}
    </>
  );
}

const LOOKS: Record<App, () => ReactNode> = {
  liveplanner: Board,
  livediagram: Drawing,
  livedocuments: Page,
  livedesign: Wireframe,
  livehuddle: Room,
  liveknowledge: Page,
  livesites: Site,
};

/** One part's first look, on its app's wash. */
export function KitFileLook({ app, className = '' }: { app: App; className?: string }) {
  const Look = LOOKS[app];
  return (
    <svg
      aria-hidden
      viewBox="0 0 160 100"
      style={inks(app)}
      className={`${INK} block h-auto w-full rounded-[10px] ring-1 ring-slate-900/5 dark:ring-white/10 ${className}`}
    >
      <rect width={160} height={100} rx={10} fill="var(--t)" />
      <Look />
    </svg>
  );
}

/** The kit's picture: its parts' looks fanned out over a wash of their apps' colours. */
export function KitFileArt({ kit }: { kit: Kit }) {
  const n = kit.parts.length;
  const wash = (dark: boolean) =>
    `linear-gradient(120deg, ${kit.parts
      .map(({ app }) => {
        const { ramp, lockup } = BRAND_APPS[app];
        return dark ? `color-mix(in srgb, ${lockup.dark.accent} 16%, #0f172a)` : ramp[100];
      })
      .join(', ')})`;
  return (
    <span
      aria-hidden
      style={{ '--kit-wash': wash(false), '--kit-wash-dark': wash(true) } as CSSProperties}
      className="relative block h-36 overflow-hidden bg-[image:var(--kit-wash)] dark:bg-[image:var(--kit-wash-dark)]"
    >
      {kit.parts.map((part, i) => (
        <span
          key={part.slot}
          className="absolute w-[44%] origin-bottom drop-shadow-[0_10px_12px_rgba(2,6,23,0.25)] transition-transform duration-micro group-hover:-translate-y-0.5"
          style={{
            left: `${n > 1 ? 6 + i * (46 / (n - 1)) : 28}%`,
            top: i % 2 ? 34 : 22,
            transform: `rotate(${(i - (n - 1) / 2) * 7}deg)`,
          }}
        >
          <KitFileLook app={part.app} />
        </span>
      ))}
    </span>
  );
}
