'use client';

// Trace's view inside Tools (docs/specs/008-canvas/trace.md "The view", "Routes between two boxes", "Keyboard and
// screen readers"): the flow card (Depends on, the traced box, Affects), Depth and Route to, the summary line, the
// traced boxes in their colours or the routes, and Copy as List and Stop Tracing at the foot.

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import {
  lucideArrowRight,
  lucideCheck,
  lucideChevronDown,
  lucideCopy,
  lucideRoute,
  lucideUnlink,
} from '@liveworkspace/icons/lucide';
import {
  Chip,
  CompactEmptyState,
  GlyphDisc,
  IconSlot,
  lucideGlyph,
  Select,
  ToolFooter,
  ToolFooterButton,
} from '@liveworkspace/ui';
import { SegmentedRadio } from '@liveworkspace/workbench/components/primitives/SegmentedRadio';
import type {
  RouteSearch,
  TraceDepth,
  TraceDirection,
  TraceHit,
  TraceResult,
} from '@liveworkspace/element-model/trace-graph';
import {
  routeLine,
  routesCappedNote,
  routesSummary,
  shortName,
  stepsWord,
  traceSummary,
} from './trace-words';

const CopyIcon = /* @__PURE__ */ lucideGlyph(lucideCopy, 16);
const CheckIcon = /* @__PURE__ */ lucideGlyph(lucideCheck, 16);
const RouteIcon = /* @__PURE__ */ lucideGlyph(lucideRoute, 20);
const ArrowIcon = /* @__PURE__ */ lucideGlyph(lucideArrowRight, 14);
const ChevronIcon = /* @__PURE__ */ lucideGlyph(lucideChevronDown, 12);
const UnlinkIcon = /* @__PURE__ */ lucideGlyph(lucideUnlink, 18);

/** How long Copy as List says Copied (or Copy Failed) before it reads Copy as List again. */
export const COPIED_MS = 2000;

export const PICK_TITLE = 'Pick a box to trace';
export const NO_ARROWS_TITLE = 'Nothing to trace yet';
export const NO_ARROWS_HINT = 'Draw an arrow from one box to another, then pick a box to trace.';
export const PICK_HINT =
  'Press a box on the canvas. Shift-click a second box for the routes between them.';
/** A phone's line: its drawer covers the canvas and it has no Shift, so the pickers do both. */
export const PICK_HINT_SHEET =
  'Choose a box below. Route to then picks a second, for the routes between them.';

/** How many rows a group shows before "Show N more". */
export const TRACE_GROUP_SHOWN = 8;

/** The two sides of a trace, in the panel's words and colours, which the canvas's rings share (trace-state.ts). */
export const SIDES = {
  upstream: {
    word: 'Depends on',
    heading: 'Depends On',
    key: 'the boxes whose arrows run into it, and theirs.',
    text: 'text-violet-700 dark:text-violet-300',
    tint: 'bg-violet-50 dark:bg-violet-500/15',
    ring: 'border-violet-300 dark:border-violet-400/60',
  },
  downstream: {
    word: 'Affects',
    heading: 'Affects',
    key: 'the boxes its arrows run to, and theirs.',
    text: 'text-teal-700 dark:text-teal-300',
    tint: 'bg-teal-50 dark:bg-teal-500/15',
    ring: 'border-teal-300 dark:border-teal-400/60',
  },
} as const;

type Side = keyof typeof SIDES;

/** The direction after a side's tile is pressed: on and off, the last side on staying on. */
export function toggleSide(direction: TraceDirection, side: Side): TraceDirection {
  const other: Side = side === 'upstream' ? 'downstream' : 'upstream';
  if (direction === 'both') return other;
  if (direction === side) return direction;
  return 'both';
}

const DEPTHS = [
  { id: '1', label: '1 step' },
  { id: '2', label: '2 steps' },
  { id: 'all', label: 'All' },
] as const;

const depthOf = (id: string): TraceDepth => (id === 'all' ? 'all' : (Number(id) as 1 | 2));

export type TraceRoutes = RouteSearch & { way: 'forward' | 'back' | 'none' };

export type TraceViewProps = {
  /** Every box an arrow joins, A to Z, for the pickers. */
  boxes: readonly { id: string; name: string }[];
  root: string | null;
  target: string | null;
  /** A box's whole name. */
  nameOf: (id: string) => string;
  direction: TraceDirection;
  depth: TraceDepth;
  onDirection: (next: TraceDirection) => void;
  onDepth: (next: TraceDepth) => void;
  /** The trace of `root`, or null with none. */
  trace: TraceResult | null;
  /** The routes from `root` to `target`, or null with no target. */
  routes: TraceRoutes | null;
  routeIndex: number;
  onRoute: (index: number) => void;
  onPickRoot: (id: string | null) => void;
  onPickTarget: (id: string | null) => void;
  /** Brings a box into view (a phone peeks at it). */
  onShow: (id: string) => void;
  /** Puts the list on the clipboard; false where the browser refused. */
  onCopy: () => Promise<boolean>;
  onClear: () => void;
  /** Each side's count at this depth, whichever direction is shown, for the tiles. */
  counts: { upstream: number; downstream: number } | null;
  /** On a phone: steps Tools aside to see the canvas. */
  onPeek: (() => void) | null;
  /** In a phone's drawer, over the canvas: the pick line names the pickers, not Shift-click. */
  sheet?: boolean;
};

// Up and Down between the buttons of a list, Home and End to the first and last.
function moveBetween(e: KeyboardEvent<HTMLElement>, selector: string): number | null {
  if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return null;
  const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(selector));
  const at = items.indexOf(document.activeElement as HTMLElement);
  if (items.length === 0) return null;
  e.preventDefault();
  const next =
    e.key === 'Home'
      ? 0
      : e.key === 'End'
        ? items.length - 1
        : Math.min(items.length - 1, Math.max(0, at + (e.key === 'ArrowDown' ? 1 : -1)));
  items[next]!.focus();
  return next;
}

const LABEL = 'text-xs font-medium text-slate-600 dark:text-slate-400';
const CHIP_SELECT =
  'max-w-[7rem] sm:max-w-[8rem] cursor-pointer appearance-none truncate rounded-[10px] border-0 bg-white outline-none focus-visible:ring-4 focus-visible:ring-brand-500/40 dark:[&>option]:bg-slate-800 py-2 pl-2.5 pr-6 text-[13px] font-semibold text-slate-900 shadow-[0_0_0_2px_theme(colors.sky.500)] dark:bg-slate-900 dark:text-slate-50 dark:shadow-[0_0_0_2px_theme(colors.sky.400)]';

const boxesWord = (n: number) => (n === 0 ? 'nothing' : n === 1 ? 'box' : 'boxes');

function Hits({
  side,
  hits,
  nameOf,
  onShow,
}: {
  side: Side;
  hits: readonly TraceHit[];
  nameOf: (id: string) => string;
  onShow: (id: string) => void;
}) {
  const [all, setAll] = useState(false);
  if (hits.length === 0) return null;
  const look = SIDES[side];
  const shown = all ? hits : hits.slice(0, TRACE_GROUP_SHOWN);
  const rest = hits.length - shown.length;
  return (
    <section data-trace-side={side} className="flex flex-col">
      <h3 className={`flex items-center gap-2 px-2 pb-1 pt-2 ${look.text}`}>
        <span className="text-[11px] font-semibold uppercase tracking-[0.06em]">
          {look.heading}
        </span>{' '}
        <Chip className={`px-1.5 text-[11px] font-semibold tabular-nums ${look.tint}`}>
          {hits.length}
        </Chip>
      </h3>
      <ul
        aria-label={`${look.heading} (${hits.length})`}
        className="flex flex-col"
        onKeyDown={(e) => void moveBetween(e, '[data-trace-row]')}
      >
        {shown.map((hit) => (
          <li key={hit.id}>
            <button
              type="button"
              data-trace-row=""
              aria-label={`${nameOf(hit.id)}, ${stepsWord(hit.steps)}, show on canvas`}
              onClick={() => onShow(hit.id)}
              className="flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[13px] text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-slate-100 dark:hover:bg-white/[0.04]"
            >
              <GlyphDisc
                size={20}
                aria-hidden
                className={`text-[11px] font-bold tabular-nums ${look.text} ${look.tint}`}
              >
                {hit.steps}
              </GlyphDisc>
              <span className="min-w-0 flex-1 truncate">{shortName(nameOf(hit.id))}</span>
              <span className="shrink-0 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {stepsWord(hit.steps)}
              </span>
            </button>
          </li>
        ))}
        {rest > 0 ? (
          <li>
            <button
              type="button"
              data-trace-row=""
              onClick={() => setAll(true)}
              className="w-full rounded-lg py-1.5 pl-[38px] pr-2 text-left text-[13px] font-medium text-brand-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300 dark:hover:bg-white/[0.04]"
            >
              Show {rest} more
            </button>
          </li>
        ) : null}
      </ul>
    </section>
  );
}

function RouteList({
  routes,
  index,
  nameOf,
  onRoute,
}: {
  routes: TraceRoutes;
  index: number;
  nameOf: (id: string) => string;
  onRoute: (index: number) => void;
}) {
  if (routes.routes.length === 0) return null;
  return (
    <>
      <div
        role="listbox"
        aria-label="Routes"
        className="flex flex-col gap-0.5"
        onKeyDown={(e) => {
          const next = moveBetween(e, '[role="option"]');
          if (next !== null) onRoute(next);
        }}
      >
        {routes.routes.map((route, i) => {
          const on = i === index;
          const names = route.boxIds.map((id) => shortName(nameOf(id)));
          return (
            <div
              key={route.boxIds.join('>')}
              role="option"
              aria-selected={on}
              aria-label={`${routeLine(names)}, ${stepsWord(route.steps)}`}
              tabIndex={on ? 0 : -1}
              onClick={() => onRoute(i)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                e.preventDefault();
                onRoute(i);
              }}
              className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 text-[12.5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                on
                  ? 'bg-brand-50 text-brand-900 dark:bg-brand-500/15 dark:text-brand-100'
                  : 'text-slate-800 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-white/[0.04]'
              }`}
            >
              <span
                aria-hidden
                className={`h-3.5 w-3.5 shrink-0 rounded-full border-[1.5px] ${
                  on
                    ? 'border-[4px] border-sky-500 dark:border-sky-400'
                    : 'border-slate-400 dark:border-slate-500'
                }`}
              />
              <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
                {names.map((name, n) => (
                  <span key={`${route.boxIds[n]}`} className="flex items-center gap-1">
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 dark:bg-white/[0.06]">
                      {name}
                    </span>
                    {n < names.length - 1 ? (
                      <span aria-hidden className="text-slate-500 dark:text-slate-400">
                        ›
                      </span>
                    ) : null}
                  </span>
                ))}
              </span>
              <span className="shrink-0 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {stepsWord(route.steps)}
              </span>
            </div>
          );
        })}
      </div>
      {routes.capped ? (
        <p className="px-2 text-xs text-slate-600 dark:text-slate-400">
          {routesCappedNote(routes.routes.length)}
        </p>
      ) : null}
    </>
  );
}

function Picker({
  label,
  value,
  none,
  boxes,
  exclude,
  onPick,
}: {
  label: string;
  value: string | null;
  none: string;
  boxes: TraceViewProps['boxes'];
  exclude: string | null;
  onPick: (id: string | null) => void;
}) {
  return (
    <Select
      aria-label={label}
      value={value ?? ''}
      onChange={(e) => onPick(e.target.value || null)}
      selectClassName="text-[13px]"
      className="w-full"
    >
      <BoxOptions none={none} boxes={boxes} exclude={exclude} />
    </Select>
  );
}

function BoxOptions({
  none,
  boxes,
  exclude,
}: {
  none: string;
  boxes: TraceViewProps['boxes'];
  exclude: string | null;
}) {
  return (
    <>
      <option value="">{none}</option>
      {boxes
        .filter((b) => b.id !== exclude)
        .map((b) => (
          <option key={b.id} value={b.id}>
            {shortName(b.name)}
          </option>
        ))}
    </>
  );
}

/** The traced box in the middle of the flow card: the Box picker itself, drawn as a chip with the sky ring. */
function BoxChip({
  value,
  boxes,
  onPick,
}: {
  value: string;
  boxes: TraceViewProps['boxes'];
  onPick: (id: string | null) => void;
}) {
  return (
    <span className="relative inline-flex min-w-0">
      <select
        aria-label="Traced box"
        value={value}
        onChange={(e) => onPick(e.target.value || null)}
        className={CHIP_SELECT}
      >
        <BoxOptions none="Choose a box…" boxes={boxes} exclude={null} />
      </select>
      <span
        aria-hidden
        className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400"
      >
        <ChevronIcon size={12} />
      </span>
    </span>
  );
}

/** A side's tile in the flow card: its word, its count and "boxes"; pressed, it is shown. */
function SideTile({
  side,
  count,
  pressed,
  disabled,
  onPress,
}: {
  side: Side;
  count: number;
  pressed: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const look = SIDES[side];
  const end = side === 'downstream';
  return (
    <button
      type="button"
      data-trace-tile={side}
      aria-pressed={pressed}
      aria-label={`${look.word}, ${count} ${count === 1 ? 'box' : 'boxes'}`}
      disabled={disabled}
      onClick={onPress}
      className={`flex min-h-14 min-w-0 flex-col gap-0.5 rounded-[10px] border-[1.5px] px-1.5 py-1.5 sm:px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-default ${
        end ? 'items-end text-right' : 'items-start text-left'
      } ${
        pressed && !disabled
          ? `${look.tint} ${look.text} ${look.ring}`
          : 'border-dashed border-slate-300 text-slate-600 hover:bg-white/70 disabled:hover:bg-transparent dark:border-slate-600 dark:text-slate-400 dark:hover:bg-slate-800/60'
      }`}
    >
      <span className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.03em] sm:text-[11px]">
        {look.word}
      </span>
      <span className="text-[22px] font-bold leading-none tabular-nums">{count}</span>
      <span className="text-[11px] leading-tight">{boxesWord(count)}</span>
    </button>
  );
}

/** The summary line (trace.md "The view"): the pick prompt, the trace's counts, or the routes'. Names cut. */
export function summaryFor({
  root,
  target,
  trace,
  routes,
  direction,
  nameOf,
}: Pick<TraceViewProps, 'root' | 'target' | 'trace' | 'routes' | 'direction' | 'nameOf'>): string {
  if (!root || !trace) return PICK_TITLE;
  const rootName = shortName(nameOf(root));
  if (routes && target)
    return routesSummary(rootName, shortName(nameOf(target)), routes.way, routes.routes.length);
  return traceSummary(rootName, direction, trace.upstream.length, trace.downstream.length);
}

const CARD =
  'rounded-[14px] border border-slate-200 bg-slate-50 p-2 dark:border-slate-700/70 dark:bg-slate-800/50';

export function TraceView(props: TraceViewProps) {
  const { boxes, root, target, nameOf, trace, routes, routeIndex, direction } = props;
  const [copied, setCopied] = useState<'ok' | 'failed' | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = async () => {
    const ok = await props.onCopy();
    setCopied(ok ? 'ok' : 'failed');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(null), COPIED_MS);
  };

  if (!root || !trace) {
    if (boxes.length === 0)
      return (
        <div className="px-3 pb-5 pt-2">
          <CompactEmptyState
            icon={<RouteIcon size={20} />}
            title={NO_ARROWS_TITLE}
            description={NO_ARROWS_HINT}
          />
        </div>
      );
    return (
      <div className="flex flex-col gap-3 px-3 pb-4 pt-1">
        <div className="flex flex-col items-center gap-2 rounded-[14px] border-[1.5px] border-dashed border-slate-300 px-4 py-4 text-center dark:border-slate-600">
          <IconSlot
            size={40}
            aria-hidden
            className="rounded-full bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
          >
            <RouteIcon size={20} />
          </IconSlot>
          <div role="status" aria-live="polite" className="flex flex-col gap-1">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-50">{PICK_TITLE}</p>
            <p className="text-[13px] leading-snug text-slate-600 dark:text-slate-400">
              {props.sheet ? PICK_HINT_SHEET : PICK_HINT}
            </p>
          </div>
          <label className="flex w-full flex-col gap-1 text-left">
            <span className={LABEL}>Box</span>
            <Picker
              label="Box"
              value={null}
              none="Choose a box…"
              boxes={boxes}
              exclude={null}
              onPick={props.onPickRoot}
            />
          </label>
        </div>
        <dl className="flex flex-col gap-1.5 px-1 text-[12.5px] leading-snug text-slate-700 dark:text-slate-300">
          {(['upstream', 'downstream'] as const).map((side) => (
            <div key={side} className="flex items-start gap-2.5">
              <span
                aria-hidden
                className={`mt-[3px] h-2.5 w-2.5 shrink-0 rounded-[3px] border-2 ${SIDES[side].tint} ${SIDES[side].ring}`}
              />
              <span>
                <dt className={`inline font-semibold ${SIDES[side].text}`}>{SIDES[side].word}</dt>
                <span aria-hidden>: </span>
                <dd className="inline">{SIDES[side].key}</dd>
              </span>
            </div>
          ))}
        </dl>
      </div>
    );
  }

  // The second box and its routes, while routes show.
  const second = routes && target ? { routes, target } : null;
  const routing = second !== null;
  const counts = props.counts ?? {
    upstream: trace.upstream.length,
    downstream: trace.downstream.length,
  };
  const lonely = counts.upstream === 0 && counts.downstream === 0;
  const summary = summaryFor(props);
  const nothing = second ? second.routes.routes.length === 0 : trace.boxIds.size <= 1;
  const press = (side: Side) => props.onDirection(toggleSide(direction, side));

  const card = second ? (
    <div className={`${CARD} flex items-center justify-center gap-2`}>
      <span className="max-w-[9rem] truncate rounded-[10px] bg-white px-2.5 py-2 text-[13px] font-semibold text-slate-900 shadow-[0_0_0_2px_theme(colors.sky.500)] dark:bg-slate-900 dark:text-slate-50 dark:shadow-[0_0_0_2px_theme(colors.sky.400)]">
        {shortName(nameOf(root))}
      </span>
      <span aria-hidden className="text-slate-500 dark:text-slate-400">
        <ArrowIcon size={14} />
      </span>
      <span className="max-w-[9rem] truncate rounded-[10px] bg-white px-2.5 py-2 text-[13px] font-semibold text-slate-900 shadow-[0_0_0_2px_theme(colors.sky.500)] dark:bg-slate-900 dark:text-slate-50 dark:shadow-[0_0_0_2px_theme(colors.sky.400)]">
        {shortName(nameOf(second.target))}
      </span>
    </div>
  ) : (
    <div
      className={`${CARD} grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch gap-1.5`}
    >
      <SideTile
        side="upstream"
        count={counts.upstream}
        pressed={direction !== 'downstream'}
        disabled={lonely}
        onPress={() => press('upstream')}
      />
      <div className="flex min-w-0 flex-col items-center justify-center gap-1">
        <div className="flex min-w-0 items-center gap-1 text-slate-500 dark:text-slate-400">
          <span aria-hidden>
            <ArrowIcon size={14} />
          </span>
          <BoxChip value={root} boxes={boxes} onPick={props.onPickRoot} />
          <span aria-hidden>
            <ArrowIcon size={14} />
          </span>
        </div>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">Traced box</span>
      </div>
      <SideTile
        side="downstream"
        count={counts.downstream}
        pressed={direction !== 'upstream'}
        disabled={lonely}
        onPress={() => press('downstream')}
      />
    </div>
  );

  const body: ReactNode = second ? (
    <RouteList routes={second.routes} index={routeIndex} nameOf={nameOf} onRoute={props.onRoute} />
  ) : lonely ? (
    <CompactEmptyState
      icon={<UnlinkIcon size={18} />}
      title={`No arrows to or from \u201c${shortName(nameOf(root))}\u201d`}
      description="Draw an arrow to or from it, or press another box."
    />
  ) : (
    <div className="flex flex-col">
      <Hits side="upstream" hits={trace.upstream} nameOf={nameOf} onShow={props.onShow} />
      <Hits side="downstream" hits={trace.downstream} nameOf={nameOf} onShow={props.onShow} />
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col gap-3 px-3 pb-3 pt-1">
        {card}
        <div className="flex flex-col gap-2 px-1">
          {routing ? null : (
            <div className="flex items-center gap-3">
              <span className={`${LABEL} w-14 shrink-0`}>Depth</span>
              <div className="min-w-0 flex-1">
                <SegmentedRadio
                  label="Depth"
                  options={DEPTHS}
                  value={String(props.depth) as (typeof DEPTHS)[number]['id']}
                  onChange={(id) => props.onDepth(depthOf(id))}
                />
              </div>
            </div>
          )}
          <label className="flex items-center gap-3">
            <span className={`${LABEL} w-14 shrink-0`}>Route to</span>
            <span className="min-w-0 flex-1">
              <Picker
                label="Route to"
                value={target}
                none="None"
                boxes={boxes}
                exclude={root}
                onPick={props.onPickTarget}
              />
            </span>
          </label>
        </div>
        <p
          role="status"
          aria-live="polite"
          className="px-1 text-[13px] leading-snug text-slate-700 dark:text-slate-300"
        >
          {lonely && !routing ? <span className="sr-only">{summary}</span> : summary}
        </p>
        {body}
      </div>
      <ToolFooter>
        {props.onPeek ? (
          <ToolFooterButton variant="secondary" onClick={props.onPeek}>
            Show on Canvas
          </ToolFooterButton>
        ) : null}
        <div className="flex gap-2">
          <ToolFooterButton variant="secondary" disabled={nothing} onClick={() => void copy()}>
            {copied === 'ok' ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
            {copied === 'ok' ? 'Copied' : copied === 'failed' ? 'Copy Failed' : 'Copy as List'}
          </ToolFooterButton>
          <ToolFooterButton variant="secondary" onClick={props.onClear} aria-keyshortcuts="Escape">
            Stop Tracing
            {props.sheet ? null : (
              <kbd
                aria-hidden
                className="rounded border border-slate-200 px-1 font-sans text-[11px] text-slate-500 dark:border-slate-600 dark:text-slate-400"
              >
                Esc
              </kbd>
            )}
          </ToolFooterButton>
        </div>
      </ToolFooter>
    </div>
  );
}
