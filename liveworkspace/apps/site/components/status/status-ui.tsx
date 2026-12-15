import { lucideGlyph } from '@livediagram/ui';
import {
  lucideBookOpen,
  lucideChartLine,
  lucideCheck,
  lucideCircleCheck,
  lucideCircleDashed,
  lucideCircleX,
  lucideClock,
  lucideCpu,
  lucideFolder,
  lucideGlobe,
  lucideHourglass,
  lucideImage,
  lucideInfo,
  lucideKey,
  lucideMegaphone,
  lucidePenTool,
  lucideRadio,
  lucideRoute,
  lucideSignal,
  lucideSparkles,
  lucideTimer,
  lucideTriangleAlert,
  lucideUsers,
} from '@liveworkspace/icons/lucide';
import { Tooltip } from '@liveworkspace/ui';
import { type KeyboardEvent, type ReactNode, useId, useState } from 'react';
import type { SpeedLevel } from '@liveworkspace/status';
import { formatUptime, SPEED_WORDS, uptimeLabel } from '@/lib/status/history';
import type { Overall, ServiceState } from '@/lib/status/probe';
import type { IconName } from '@liveworkspace/status';

// The status page's pieces (liveworkspace/docs/specs/010-site/site.md "Status"): every state as an icon and a word, never colour
// alone, the service icons, the uptime figures and the legend.

const ICONS: Record<IconName, ReturnType<typeof lucideGlyph>> = {
  globe: lucideGlyph(lucideGlobe, 18),
  key: lucideGlyph(lucideKey, 18),
  folder: lucideGlyph(lucideFolder, 18),
  users: lucideGlyph(lucideUsers, 18),
  chart: lucideGlyph(lucideChartLine, 18),
  image: lucideGlyph(lucideImage, 18),
  cpu: lucideGlyph(lucideCpu, 18),
  radio: lucideGlyph(lucideRadio, 18),
  route: lucideGlyph(lucideRoute, 18),
  pen: lucideGlyph(lucidePenTool, 18),
  megaphone: lucideGlyph(lucideMegaphone, 18),
  book: lucideGlyph(lucideBookOpen, 18),
  sparkles: lucideGlyph(lucideSparkles, 18),
};

export function ServiceIcon({ name }: { name: IconName }) {
  const Icon = ICONS[name];
  return <Icon />;
}

type StateLook = {
  word: string;
  // What the state means, for the legend and the badge's title.
  meaning: string;
  icon: ReturnType<typeof lucideGlyph>;
  // The badge: tinted ground, ink and ring, light and dark.
  badge: string;
  // A solid swatch for the strip and dots.
  swatch: string;
};

export const STATE_LOOK: Record<ServiceState, StateLook> = {
  up: {
    word: 'Operational',
    meaning: 'Answered as it should, in good time.',
    icon: lucideGlyph(lucideCircleCheck, 14),
    badge:
      'bg-emerald-50 text-emerald-800 ring-emerald-600/20 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/25',
    swatch: 'bg-emerald-500 dark:bg-emerald-400',
  },
  reached: {
    word: 'Reached',
    meaning:
      'Another site answered. Browsers keep its reply private, so this says it is there, not what it said.',
    icon: lucideGlyph(lucideSignal, 14),
    badge:
      'bg-teal-50 text-teal-800 ring-teal-600/20 dark:bg-teal-400/10 dark:text-teal-300 dark:ring-teal-400/25',
    swatch: 'bg-teal-500 dark:bg-teal-400',
  },
  slow: {
    word: 'Slow',
    meaning: 'Answered, but took more than 1.5 seconds.',
    icon: lucideGlyph(lucideClock, 14),
    badge:
      'bg-amber-50 text-amber-800 ring-amber-600/25 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/25',
    swatch: 'bg-amber-500 dark:bg-amber-400',
  },
  down: {
    word: 'Down',
    meaning: 'No answer in 10 seconds, or an answer it shouldn’t give.',
    icon: lucideGlyph(lucideCircleX, 14),
    badge:
      'bg-rose-50 text-rose-800 ring-rose-600/20 dark:bg-rose-400/10 dark:text-rose-300 dark:ring-rose-400/25',
    swatch: 'bg-rose-500 dark:bg-rose-400',
  },
  checking: {
    word: 'Checking',
    meaning: 'The first check is on its way.',
    icon: lucideGlyph(lucideCircleDashed, 14),
    badge:
      'bg-slate-100 text-slate-600 ring-slate-500/15 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-400/20',
    swatch: 'bg-slate-300 dark:bg-slate-600',
  },
  skipped: {
    word: 'Not checked',
    meaning: 'Not checked from this address; the row says why.',
    icon: lucideGlyph(lucideInfo, 14),
    badge:
      'bg-slate-100 text-slate-600 ring-slate-500/15 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-400/20',
    swatch: 'bg-slate-300 dark:bg-slate-600',
  },
};

// Holds the room of the words in `data-hold` as well as its own (liveworkspace/docs/specs/010-site/site.md "Status",
// "The page holds still"): a one-cell grid, the live words in its one child and an invisible copy of the held words in
// its `::after`, which assistive tech and the page's text never read. So words that arrive shorter than the checking
// words they replace never pull up or narrow what is around them.
export const HOLD =
  'grid *:col-start-1 *:row-start-1 after:invisible after:col-start-1 after:row-start-1 after:content-[attr(data-hold)]';

export function StateBadge({
  state,
  size = 'md',
  word,
  hold,
}: {
  state: ServiceState;
  size?: 'sm' | 'md';
  // Words in place of the state's own (a group's "2 of 7 slow").
  word?: string;
  // Words whose width the badge keeps however short its own are ("Checking", on the jump links).
  hold?: string;
}) {
  const look = STATE_LOOK[state];
  const Icon = look.icon;
  const words = word ?? look.word;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full font-semibold whitespace-nowrap ring-1 ring-inset ${look.badge} ${size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'}`}
    >
      <span className={state === 'checking' ? 'lw-status-spin inline-flex' : 'inline-flex'}>
        <Icon />
      </span>
      {hold ? (
        <span data-hold={hold} className={`${HOLD} justify-items-center`}>
          <span className="text-optical-line">{words}</span>
        </span>
      ) : (
        <span className="text-optical-line">{words}</span>
      )}
    </span>
  );
}

// An uptime over the stored window: "99.95% Uptime" beside a group's summary (`chip`), or the figure alone in the
// page's Uptime tile (`plain`). Focusable, so the keyboard reaches the tooltip that names its window.
export function UptimeFigure({
  percent,
  days,
  variant = 'chip',
}: {
  percent: number;
  days: number;
  variant?: 'chip' | 'plain';
}) {
  const label = uptimeLabel(percent, days);
  return (
    <Tooltip label={label}>
      <span
        role="img"
        tabIndex={0}
        aria-label={label}
        data-uptime={percent}
        className={
          variant === 'chip'
            ? 'inline-flex shrink-0 cursor-default items-center gap-1 rounded-full bg-white/70 px-2.5 py-1 text-xs font-medium whitespace-nowrap text-slate-600 ring-1 ring-slate-200 ring-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lw-ink)] dark:bg-slate-900/60 dark:text-slate-300 dark:ring-slate-700 dark:focus-visible:outline-[var(--lw-ink-dark)]'
            : 'cursor-default rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:focus-visible:outline-white'
        }
      >
        <span
          className={
            variant === 'chip'
              ? 'text-optical-line font-mono font-semibold tabular-nums text-slate-900 dark:text-white'
              : undefined
          }
        >
          {formatUptime(percent)}
        </span>
        {variant === 'chip' ? <span className="text-optical-line"> Uptime</span> : null}
      </span>
    </Tooltip>
  );
}

type SpeedLook = { icon: ReturnType<typeof lucideGlyph>; chip: string; ink: string };

// A performance level's look (liveworkspace/docs/specs/010-site/site.md "Status", "Performance"): an icon and the words
// always, the colour only beside them. The chip's tints are the state badges'; `ink` is the page tile's words.
export const SPEED_LOOK: Record<SpeedLevel | 'none', SpeedLook> = {
  normal: {
    icon: lucideGlyph(lucideTimer, 14),
    chip: STATE_LOOK.up.badge,
    ink: 'text-emerald-700 dark:text-emerald-300',
  },
  slow: {
    icon: lucideGlyph(lucideHourglass, 14),
    chip: STATE_LOOK.slow.badge,
    ink: 'text-amber-700 dark:text-amber-300',
  },
  very: {
    icon: lucideGlyph(lucideHourglass, 14),
    chip: 'bg-orange-50 text-orange-800 ring-orange-600/25 dark:bg-orange-400/10 dark:text-orange-300 dark:ring-orange-400/25',
    ink: 'text-orange-700 dark:text-orange-300',
  },
  none: {
    icon: lucideGlyph(lucideTimer, 14),
    chip: STATE_LOOK.checking.badge,
    ink: 'text-slate-600 dark:text-slate-300',
  },
};

// A performance badge (liveworkspace/docs/specs/010-site/site.md "Status", "Performance"): the level as an icon and
// words, a button whose card (the level, the figure and its windows) opens on hover, focus or a tap, and closes on a
// second tap, Escape, or the pointer or focus leaving. The card is placed against the nearest positioned ancestor (the
// group header's chip row, the page tile), so it spans that rather than running off a phone's edge. Its words are the
// button's description too, read whether or not the card is drawn.
export function SpeedBadge({
  level,
  detail,
  variant = 'chip',
}: {
  level: SpeedLevel | null;
  detail: string;
  // `chip` in a group's header, its card below; `plain` in the page's tile, its card above (the hero would cut it).
  variant?: 'chip' | 'plain';
}) {
  const key = level ?? 'none';
  const look = SPEED_LOOK[key];
  const Icon = look.icon;
  const words = SPEED_WORDS[key];
  const id = useId();
  const [open, setOpen] = useState(false);
  // Opened by a click or tap: the pointer leaving keeps it open, a second press closes it.
  const [pinned, setPinned] = useState(false);
  const close = () => {
    setOpen(false);
    setPinned(false);
  };
  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Escape' && open) {
      e.stopPropagation();
      close();
    }
  };
  return (
    <>
      <button
        type="button"
        data-speed={key}
        aria-expanded={open}
        aria-describedby={`${id}-detail`}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') setOpen(true);
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse' && !pinned) setOpen(false);
        }}
        onFocus={() => setOpen(true)}
        onBlur={close}
        onClick={() => {
          if (pinned) close();
          else {
            setPinned(true);
            setOpen(true);
          }
        }}
        onKeyDown={onKey}
        className={
          variant === 'chip'
            ? `relative touch-target-y inline-flex shrink-0 cursor-default items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ring-1 ring-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lw-ink)] dark:focus-visible:outline-[var(--lw-ink-dark)] ${look.chip}`
            : `inline-flex cursor-default items-center gap-1.5 rounded-md font-sans text-sm font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:focus-visible:outline-white ${look.ink}`
        }
      >
        <span aria-hidden className="inline-flex">
          <Icon />
        </span>
        <span className="text-optical-line">{words}</span>
      </button>
      <span id={`${id}-detail`} hidden>
        {detail}
      </span>
      {open ? (
        <span
          aria-hidden
          data-speed-card
          className={`pointer-events-none absolute inset-x-0 z-20 block w-auto rounded-xl border border-slate-200 bg-white p-3 text-left font-sans text-xs leading-relaxed font-normal whitespace-normal text-slate-600 shadow-lg shadow-slate-900/10 sm:left-auto sm:w-72 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:shadow-black/40 ${variant === 'chip' ? 'top-full mt-2' : 'bottom-full mb-2 sm:left-0'}`}
        >
          <span className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
            <span className={`inline-flex ${look.ink}`}>
              <Icon />
            </span>
            {words}
          </span>
          <span className="mt-1 block">{detail}</span>
        </span>
      ) : null}
    </>
  );
}

type OverallLook = { icon: ReturnType<typeof lucideGlyph>; orb: string; glow: string; ink: string };

export const OVERALL_LOOK: Record<Overall, OverallLook> = {
  checking: {
    icon: lucideGlyph(lucideCircleDashed, 36),
    orb: 'bg-slate-500 dark:bg-slate-500',
    glow: 'rgb(100 116 139 / 0.18)',
    ink: 'text-slate-600 dark:text-slate-300',
  },
  operational: {
    icon: lucideGlyph(lucideCheck, 36),
    orb: 'bg-emerald-500 dark:bg-emerald-500',
    glow: 'rgb(16 185 129 / 0.22)',
    ink: 'text-emerald-700 dark:text-emerald-300',
  },
  slow: {
    icon: lucideGlyph(lucideClock, 36),
    orb: 'bg-amber-500 dark:bg-amber-500',
    glow: 'rgb(245 158 11 / 0.22)',
    ink: 'text-amber-700 dark:text-amber-300',
  },
  outage: {
    icon: lucideGlyph(lucideTriangleAlert, 36),
    orb: 'bg-orange-500 dark:bg-orange-500',
    glow: 'rgb(249 115 22 / 0.22)',
    ink: 'text-orange-700 dark:text-orange-300',
  },
  major: {
    icon: lucideGlyph(lucideCircleX, 36),
    orb: 'bg-rose-500 dark:bg-rose-500',
    glow: 'rgb(244 63 94 / 0.24)',
    ink: 'text-rose-700 dark:text-rose-300',
  },
};

/** "84 ms", "1.6 s". */
export function formatMs(ms: number): string {
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)} s`;
}

/** "just now", "12 s ago", "3 min ago", "5 h ago", "2 days ago": a run that stopped days back reads in days. */
export function formatAgo(at: number, now: number): string {
  const s = Math.max(0, Math.round((now - at) / 1000));
  if (s < 5) return 'just now';
  if (s < 60) return `${s} s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? '1 day ago' : `${d} days ago`;
}

const LEGEND: ServiceState[] = ['up', 'reached', 'slow', 'down', 'checking', 'skipped'];

export function Legend({ children }: { children?: ReactNode }) {
  return (
    <section
      aria-labelledby="status-legend"
      className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 dark:border-slate-800 dark:bg-slate-900"
    >
      <h2
        id="status-legend"
        className="text-base font-semibold tracking-tight text-slate-900 dark:text-white"
      >
        How to read this page
      </h2>
      <dl className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
        {LEGEND.map((state) => (
          <div key={state} className="flex flex-col items-start gap-1.5">
            <dt>
              <StateBadge state={state} />
            </dt>
            <dd className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {STATE_LOOK[state].meaning}
            </dd>
          </div>
        ))}
      </dl>
      {children}
    </section>
  );
}
