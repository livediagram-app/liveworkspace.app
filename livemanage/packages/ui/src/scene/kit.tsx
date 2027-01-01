import type { ReactNode } from 'react';
import {
  lucideCheck,
  lucideLock,
  lucideMessageSquare,
  lucideTag,
  lucideThumbsDown,
  lucideThumbsUp,
  lucideChartLine,
} from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveworkspace/ui';
import { BrandMark } from '../Brand';
import { Portrait } from './Portrait';

// The pieces every scene is laid out from, at the app's own sizes and colours. All of it is decoration: each scene
// carries one name, and nothing inside it is read out or can be focused.

const LockIcon = lucideGlyph(lucideLock, 11);
const CheckIcon = lucideGlyph(lucideCheck, 11);
const TagIcon = lucideGlyph(lucideTag, 11);
const UpIcon = lucideGlyph(lucideThumbsUp, 12);
const DownIcon = lucideGlyph(lucideThumbsDown, 12);
export const PerformanceIcon = lucideGlyph(lucideChartLine, 16);
export const CommentIcon = lucideGlyph(lucideMessageSquare, 16);

export const INK = 'text-slate-900 dark:text-slate-100';
export const SOFT = 'text-slate-600 dark:text-slate-300';
export const LINE = 'border-slate-200 dark:border-slate-700';
/** The app's own page: warm off-white under a dot grid. */
export const PAPER =
  'bg-[#faf9f6] [background-image:radial-gradient(#d9dee7_1px,transparent_1px)] [background-size:18px_18px] dark:bg-slate-950 dark:[background-image:radial-gradient(#1e293b_1px,transparent_1px)]';
export const CARD = `rounded-xl border bg-white dark:bg-slate-900 ${LINE}`;
/** Performance is blue wherever it shows, so it never reads as a catchup. */
export const BLUE = 'bg-[#dbeafe] text-[#1d4ed8] dark:bg-[#172f5f] dark:text-[#93c5fd]';
export const GOLD = 'bg-[#fdf5c4] text-[#7d5a00] dark:bg-[#473607] dark:text-[#fcd34d]';
export const GOLD_FILL = 'bg-[#f5c518] text-[#2a1f00]';

export function Pill({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <span
      className={`inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold ${tone}`}
    >
      <span className="inline-flex items-center gap-1 text-optical-line">{children}</span>
    </span>
  );
}

const SLATE = 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200';
const GREEN = 'bg-[#d1fae5] text-[#065f46] dark:bg-[#063f31] dark:text-[#6ee7b7]';
const RED = 'bg-[#fde3d3] text-[#8f1c12] dark:bg-[#54210f] dark:text-[#fdba9b]';

export const Theme = ({ children }: { children: ReactNode }) => (
  <Pill tone={SLATE}>
    <TagIcon />
    <span className="text-optical-line">{children}</span>
  </Pill>
);

export const Verdict = ({ good }: { good: boolean }) => (
  <Pill tone={good ? GREEN : RED}>
    {good ? <UpIcon /> : <DownIcon />}
    <span className="text-optical-line">{good ? 'Good' : 'Bad'}</span>
  </Pill>
);

export const Private = () => (
  <Pill tone={GREEN}>
    <LockIcon />
    <span className="text-optical-line">Private</span>
  </Pill>
);

/** Who an action is for: you (SO) in indigo, Priya in teal. */
export function Initials({ who }: { who: 'SO' | 'PN' | 'OP' }) {
  const fill = { SO: 'bg-[#4338ca]', PN: 'bg-[#0f766e]', OP: 'bg-[#1d4ed8]' }[who];
  return (
    <span
      className={`flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold text-white ${fill}`}
    >
      <span className="text-optical-centre">{who}</span>
    </span>
  );
}

export function Tick({ done = false }: { done?: boolean }) {
  return (
    <span
      className={`mt-px flex size-4.5 shrink-0 items-center justify-center rounded-[5px] ${done ? GOLD_FILL : 'border-[1.5px] border-slate-400 dark:border-slate-500'}`}
    >
      {done ? <CheckIcon /> : null}
    </span>
  );
}

export function Action({
  children,
  due,
  who,
  done,
  late,
}: {
  children: ReactNode;
  due?: string;
  who: 'SO' | 'PN' | 'OP';
  done?: boolean;
  late?: boolean;
}) {
  return (
    <div className="flex items-start gap-2.5">
      <Tick done={done} />
      <div className="min-w-0 flex-1 text-[13px] leading-snug">
        <p className={done ? 'text-slate-500 line-through dark:text-slate-400' : INK}>{children}</p>
        {due ? (
          <p
            className={
              late ? 'text-xs font-semibold text-[#b42318] dark:text-[#fdba9b]' : `text-xs ${SOFT}`
            }
          >
            {due}
          </p>
        ) : null}
      </div>
      <Initials who={who} />
    </div>
  );
}

export const Label = ({ children }: { children: ReactNode }) => (
  <p className={`text-xs font-semibold ${SOFT}`}>{children}</p>
);

export const Primary = ({ children }: { children: ReactNode }) => (
  <span
    className={`inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-[13px] font-semibold ${GOLD_FILL}`}
  >
    <span className="text-optical-line">{children}</span>
  </span>
);

export const Quiet = ({ children }: { children: ReactNode }) => (
  <span
    className={`inline-flex h-9 items-center justify-center whitespace-nowrap rounded-lg border bg-white px-4 text-[13px] font-medium dark:bg-slate-900 ${LINE} ${INK}`}
  >
    <span className="text-optical-line">{children}</span>
  </span>
);

const TABS = ['Timeline', 'Year', 'Actions', 'Journeys', 'Performance', 'Files'] as const;
export type Tab = (typeof TABS)[number];

/** One named scene. `label` is the only thing a screen reader hears. */
export function Scene({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="img" aria-label={label} className="@container w-full">
      <div aria-hidden>{children}</div>
    </div>
  );
}

/** The app's window on Priya's file: its bar, a screen, and the tabs along the foot. */
export function AppWindow({
  tab,
  children,
  className = '',
}: {
  tab: Tab;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col overflow-hidden rounded-2xl border bg-white shadow-[0_24px_60px_-28px_rgb(43_30_0/0.4)] dark:bg-slate-900 dark:shadow-[0_24px_60px_-28px_rgb(0_0_0/0.9)] ${LINE} ${className}`}
    >
      <div className={`flex h-12 shrink-0 items-center gap-2.5 border-b px-4 ${LINE}`}>
        <BrandMark className="size-6" />
        <span className={`text-sm font-medium ${INK}`}>Priya Nair</span>
        <span className="ml-auto">
          <Private />
        </span>
      </div>
      <div className={`min-h-0 flex-1 ${PAPER}`}>{children}</div>
      <div
        className={`flex h-10 shrink-0 items-end gap-1 border-t bg-slate-100 px-3 text-[13px] dark:bg-slate-950 ${LINE}`}
      >
        {TABS.map((name) => (
          <span
            key={name}
            className={`flex h-8 items-center rounded-t-lg px-3 ${name === tab ? `border border-b-0 bg-white font-semibold text-[#7d5a00] dark:bg-slate-900 dark:text-[#fcd34d] ${LINE}` : SOFT} ${name !== tab && TABS.indexOf(name) > 2 ? 'max-sm:hidden' : ''}`}
          >
            <span className="text-optical-line">{name}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** A panel on its own over the app's paper: a dialog, a form, a rule. */
export function Panel({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={`rounded-2xl border p-4 @lg:p-8 ${PAPER} ${LINE}`}>
      <div
        className={`mx-auto max-w-xl overflow-hidden rounded-2xl border bg-white shadow-[0_24px_60px_-28px_rgb(43_30_0/0.4)] dark:bg-slate-900 dark:shadow-[0_24px_60px_-28px_rgb(0_0_0/0.9)] ${LINE}`}
      >
        <div className={`flex h-13 items-center justify-between gap-3 border-b px-5 ${LINE}`}>
          <span className={`text-[15px] font-semibold ${INK}`}>{title}</span>
          {aside}
        </div>
        {children}
      </div>
    </div>
  );
}

export function Someone({
  who,
  name,
  line,
}: {
  who: 'priya' | 'owen' | 'ella' | 'tess';
  name: string;
  line: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Portrait who={who} className="size-9 shrink-0 rounded-lg" />
      <div className="min-w-0 text-[13px] leading-snug">
        <p className={`truncate font-semibold ${INK}`}>{name}</p>
        <p className={`truncate text-xs ${SOFT}`}>{line}</p>
      </div>
    </div>
  );
}
