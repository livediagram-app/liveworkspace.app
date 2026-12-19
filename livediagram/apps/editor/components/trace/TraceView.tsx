'use client';

// Trace's view inside Tools (docs/specs/008-canvas/trace.md "The view", "Routes between two boxes", "Keyboard and
// screen readers"): the Box and Route to pickers, Direction and Depth, the summary line, the traced boxes or the
// routes, and Copy as List and Clear at the foot.

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { lucideCheck, lucideCopy, lucideRoute } from '@liveworkspace/icons/lucide';
import {
  CompactEmptyState,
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

const DIRECTIONS = [
  { id: 'upstream', label: 'Upstream' },
  { id: 'downstream', label: 'Downstream' },
  { id: 'both', label: 'Both' },
] as const satisfies readonly { id: TraceDirection; label: string }[];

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
const GROUP_TITLE = 'px-2 pb-1 pt-2 text-xs font-semibold text-slate-700 dark:text-slate-300';

function HitList({
  title,
  hits,
  nameOf,
  onShow,
}: {
  title: string | null;
  hits: readonly TraceHit[];
  nameOf: (id: string) => string;
  onShow: (id: string) => void;
}) {
  if (hits.length === 0) return null;
  const list = (
    <ul
      aria-label={title ?? 'Traced boxes'}
      className="flex flex-col"
      onKeyDown={(e) => void moveBetween(e, '[data-trace-row]')}
    >
      {hits.map((hit) => {
        const name = shortName(nameOf(hit.id));
        return (
          <li key={hit.id}>
            <button
              type="button"
              data-trace-row=""
              aria-label={`${nameOf(hit.id)}, ${stepsWord(hit.steps)}, show on canvas`}
              onClick={() => onShow(hit.id)}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-slate-100 dark:hover:bg-white/[0.04]"
            >
              <span className="min-w-0 flex-1 truncate">{name}</span>
              <span className="shrink-0 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {stepsWord(hit.steps)}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
  if (!title) return list;
  return (
    <section>
      <h3 className={GROUP_TITLE}>
        {title} ({hits.length})
      </h3>
      {list}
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
          const line = routeLine(route.boxIds.map((id) => shortName(nameOf(id))));
          return (
            <div
              key={route.boxIds.join('>')}
              role="option"
              aria-selected={on}
              tabIndex={on ? 0 : -1}
              onClick={() => onRoute(i)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                e.preventDefault();
                onRoute(i);
              }}
              className={`flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                on
                  ? 'bg-brand-50 text-brand-900 dark:bg-brand-500/15 dark:text-brand-100'
                  : 'text-slate-800 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-white/[0.04]'
              }`}
            >
              <span className="min-w-0 flex-1 break-words leading-snug">{line}</span>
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
    <label className="flex min-w-0 flex-1 flex-col gap-1">
      <span className={LABEL}>{label}</span>
      <Select
        value={value ?? ''}
        onChange={(e) => onPick(e.target.value || null)}
        selectClassName="text-[13px]"
        className="w-full"
      >
        <option value="">{none}</option>
        {boxes
          .filter((b) => b.id !== exclude)
          .map((b) => (
            <option key={b.id} value={b.id}>
              {shortName(b.name)}
            </option>
          ))}
      </Select>
    </label>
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

export function TraceView(props: TraceViewProps) {
  const { boxes, root, target, nameOf, trace, routes, routeIndex } = props;
  const [copied, setCopied] = useState<'ok' | 'failed' | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = async () => {
    const ok = await props.onCopy();
    setCopied(ok ? 'ok' : 'failed');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(null), COPIED_MS);
  };

  const pickers = (
    <div className="flex gap-2">
      <Picker
        label="Box"
        value={root}
        none="Choose a box…"
        boxes={boxes}
        exclude={null}
        onPick={props.onPickRoot}
      />
      {root ? (
        <Picker
          label="Route to"
          value={target}
          none="None"
          boxes={boxes}
          exclude={root}
          onPick={props.onPickTarget}
        />
      ) : null}
    </div>
  );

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
        <div className="flex flex-col gap-1 px-1" role="status" aria-live="polite">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-50">{PICK_TITLE}</p>
          <p className="text-[13px] leading-snug text-slate-600 dark:text-slate-400">
            {props.sheet ? PICK_HINT_SHEET : PICK_HINT}
          </p>
        </div>
        <div className="px-1">{pickers}</div>
      </div>
    );
  }

  const summary = summaryFor(props);
  const body: ReactNode =
    routes && target ? (
      <RouteList routes={routes} index={routeIndex} nameOf={nameOf} onRoute={props.onRoute} />
    ) : (
      <div className="flex flex-col">
        <HitList
          title={props.direction === 'both' ? 'Depends On' : null}
          hits={trace.upstream}
          nameOf={nameOf}
          onShow={props.onShow}
        />
        <HitList
          title={props.direction === 'both' ? 'Affects' : null}
          hits={trace.downstream}
          nameOf={nameOf}
          onShow={props.onShow}
        />
      </div>
    );
  const nothing = routes && target ? routes.routes.length === 0 : trace.boxIds.size <= 1;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col gap-3 px-3 pb-3 pt-1">
        <div className="px-1">{pickers}</div>
        {routes && target ? null : (
          <div className="flex flex-col gap-2 px-1">
            <div className="flex flex-col gap-1">
              <span className={LABEL}>Direction</span>
              <SegmentedRadio
                label="Direction"
                options={DIRECTIONS}
                value={props.direction}
                onChange={props.onDirection}
              />
            </div>
            <div className="flex flex-col gap-1">
              <span className={LABEL}>Depth</span>
              <SegmentedRadio
                label="Depth"
                options={DEPTHS}
                value={String(props.depth) as (typeof DEPTHS)[number]['id']}
                onChange={(id) => props.onDepth(depthOf(id))}
              />
            </div>
          </div>
        )}
        <p
          role="status"
          aria-live="polite"
          className="px-1 text-sm font-semibold leading-snug text-slate-900 dark:text-slate-50"
        >
          {summary}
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
          <ToolFooterButton variant="primary" disabled={nothing} onClick={() => void copy()}>
            {copied === 'ok' ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
            {copied === 'ok' ? 'Copied' : copied === 'failed' ? 'Copy Failed' : 'Copy as List'}
          </ToolFooterButton>
          <ToolFooterButton variant="secondary" onClick={props.onClear}>
            Clear
          </ToolFooterButton>
        </div>
      </ToolFooter>
    </div>
  );
}
