'use client';

// A kit's run, the docked bar's card in place of the setup (liveworkspace/docs/specs/010-site/site.md "Start a
// Project"): a tile per part, two across from sm and one column on a phone, an odd last tile spanning the row (spinning
// while the index works, then made with Open, or not made), each the same size in every state, led by the part's own
// name (the project's is in the card's words and each Open's label), which wraps to two lines with a tooltip past
// that, a row for the connections, and what to do next:
// Open Folder and Start Another once ready; Retry and Remove Files when partly made, Remove asking once in
// place in a quiet confirm panel; Try Again alone when nothing was made. A failed run's title has a rose status
// disc and a line saying how much was made. The outcome is read out politely.
import { Callout } from '@liveworkspace/ui/callout';
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import type { Kit, KitRun, Level } from '@liveworkspace/index-client';
import { BrandMark } from '@liveworkspace/brand';
import { explorerPath } from '@liveworkspace/explorer';
import { ACCOUNT_BUTTON as BUTTON } from '@liveworkspace/settings-ui';
import { lucideGlyph, Spinner, Tooltip } from '@liveworkspace/ui';
import {
  lucideCheck,
  lucideCircleAlert,
  lucideLink,
  lucideTrash2,
  lucideX,
} from '@liveworkspace/icons/lucide';
import { appItemHref } from '@/lib/explorer/item-addresses';
import { DOCK } from './KitSetup';
import {
  appName,
  connectionsLine,
  madeParts,
  OUTCOME_TITLES,
  outcomeLine,
  partLine,
  removeWords,
  runOutcome,
} from './kit-words';
import type { KitPhase } from './useKitRun';

const CheckGlyph = lucideGlyph(lucideCheck, 14);
const CrossGlyph = lucideGlyph(lucideX, 14);
const LinkGlyph = lucideGlyph(lucideLink, 16);
const AlertGlyph = lucideGlyph(lucideCircleAlert, 16);
const BinGlyph = lucideGlyph(lucideTrash2, 16);

type RowState = 'busy' | 'made' | 'failed';

function StateMark({ state }: { state: RowState }) {
  if (state === 'busy')
    return (
      <span className="text-slate-500 dark:text-slate-400">
        <Spinner size={16} />
      </span>
    );
  // A tick fades in as its part is made (motion on add); reduced motion shows it at once.
  return state === 'made' ? (
    <span className="flex size-5 motion-safe:animate-fade-in items-center justify-center rounded-full bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950">
      <CheckGlyph />
    </span>
  ) : (
    <span className="flex size-5 items-center justify-center rounded-full bg-red-600 text-white dark:bg-red-500 dark:text-slate-950">
      <CrossGlyph />
    </span>
  );
}

// A part's tile holds its name and its line under them, the same spinning as made (its Open's place is kept), so
// nothing moves as parts arrive; the connections row is a little shorter.
const PART_HEIGHT = 'min-h-16';
const LINE_HEIGHT = 'min-h-14';

function Row({
  icon,
  title,
  detail,
  state,
  action,
  wide = false,
  part = false,
}: {
  wide?: boolean;
  // A part's tile: its name wraps to two lines (a tooltip carries the rest), and its height is kept in every state.
  part?: boolean;
  icon: ReactNode;
  title: string;
  detail: string;
  state: RowState;
  action?: ReactNode;
}) {
  const name = (
    <span
      className={`text-sm font-medium text-slate-900 dark:text-white ${part ? 'line-clamp-2 break-words' : 'truncate'}`}
    >
      {title}
    </span>
  );
  return (
    <li
      data-kit-tile={part ? '' : undefined}
      className={`flex ${part ? PART_HEIGHT : LINE_HEIGHT} items-center ${part ? 'gap-2 lg:gap-3' : 'gap-3'} rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800 ${wide ? 'sm:col-span-full' : ''}`}
    >
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
      >
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        {part ? <Tooltip label={title}>{name}</Tooltip> : name}
        <span
          className={`${part ? 'break-words' : 'truncate'} text-xs ${state === 'failed' ? 'text-red-700 dark:text-red-400' : 'text-slate-500 dark:text-slate-400'}`}
        >
          {detail}
        </span>
      </span>
      {action}
      <span aria-hidden className="flex w-5 justify-center">
        <StateMark state={state} />
      </span>
    </li>
  );
}

// Open, narrower below lg, where two tiles share a tablet's width and the kind line needs the room.
const OPEN = `${BUTTON.secondary} relative touch-target-y shrink-0 py-1.5 text-xs max-lg:px-3`;

/** Whether a part's tile spans the row: the last of an odd count, so two across never leaves a lone half tile. */
export const lastOfOdd = (index: number, count: number): boolean =>
  count % 2 === 1 && index === count - 1;

export function KitRunCard({
  kit,
  project,
  level,
  phase,
  error,
  onRetry,
  onAskRemove,
  onCancelRemove,
  onRemove,
  onReset,
}: {
  kit: Kit;
  project: string;
  level: Level;
  phase: Exclude<KitPhase, { kind: 'setup' }>;
  error: string | null;
  onRetry: () => void;
  onAskRemove: () => void;
  onCancelRemove: () => void;
  onRemove: () => void;
  onReset: () => void;
}) {
  const running = phase.kind === 'running';
  // While Remove Files deletes, what was made spins again until the one request answers.
  const removing = phase.kind === 'removing';
  const asking = phase.kind === 'confirming' || removing;
  // While running, a retry's earlier parts stand as made; everything else spins.
  const run = running ? null : phase.run;
  const earlier = running ? phase.run : null;
  const outcome = run ? runOutcome(run) : null;
  const connections = connectionsLine(kit, level, run);
  const line = run ? outcomeLine(kit, run, project) : null;
  const removingLinks = removing && (run?.connections.made ?? 0) > 0;
  const itemOf = (slot: string) =>
    (run ?? earlier)?.parts.find((p) => p.slot === slot)?.itemId ?? null;
  return (
    <section
      aria-labelledby="kit-run-title"
      aria-busy={running || removing}
      className={`${DOCK} p-4 sm:p-5`}
    >
      <div aria-live="polite" className="flex items-start gap-3">
        {line ? (
          // A failed run's status disc: the card itself stays white, so the failure reads without shouting.
          <span
            aria-hidden
            data-kit-status=""
            className="mt-px flex size-8 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600 ring-1 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30"
          >
            <AlertGlyph />
          </span>
        ) : null}
        <div className="min-w-0 flex-1">
          <h2
            id="kit-run-title"
            className="text-lg font-semibold tracking-tight text-balance text-slate-900 dark:text-white"
          >
            {outcome ? OUTCOME_TITLES[outcome] : `Creating ${project}…`}
          </h2>
          {line ? (
            <p className="mt-0.5 text-sm text-pretty break-words text-slate-600 dark:text-slate-400">
              {line}
            </p>
          ) : null}
        </div>
      </div>
      <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {kit.parts.map((part, i) => {
          const id = itemOf(part.slot);
          const state: RowState =
            id && removing ? 'busy' : id ? 'made' : running ? 'busy' : 'failed';
          const open = state === 'made' && id && !running;
          return (
            <Row
              key={part.slot}
              part
              wide={lastOfOdd(i, kit.parts.length)}
              icon={<BrandMark app={part.app} className="size-5" />}
              title={part.name}
              detail={
                state === 'failed'
                  ? `Couldn’t be made in ${appName(part.app)}`
                  : removing
                    ? 'Deleting…'
                    : partLine(part.app)
              }
              state={state}
              action={
                open ? (
                  <a
                    href={appItemHref(part.app, id)}
                    className={`${OPEN} motion-safe:animate-fade-in`}
                    aria-label={`Open ${project} ${part.name}`}
                  >
                    Open
                  </a>
                ) : (
                  // Open's place, kept while the part is made (and where it could not be), so the name never
                  // rewraps and the tile never moves as Open arrives.
                  <span aria-hidden className={`${OPEN} invisible`}>
                    Open
                  </span>
                )
              }
            />
          );
        })}
        <Row
          wide
          icon={<LinkGlyph />}
          title="Connections"
          detail={removingLinks ? 'Deleting…' : connections.text}
          state={running || removingLinks ? 'busy' : connections.failed ? 'failed' : 'made'}
        />
      </ul>
      {/* Remove Files' refusal is said in its own panel; any other here, under the tiles. */}
      {error && !asking ? (
        <Callout tone="error" role="alert" className="mt-4">
          {error}
        </Callout>
      ) : null}
      {run ? (
        <RunActions
          kit={kit}
          run={run}
          outcome={outcome!}
          error={asking ? error : null}
          confirming={phase.kind === 'confirming'}
          removing={removing}
          onRetry={onRetry}
          onAskRemove={onAskRemove}
          onCancelRemove={onCancelRemove}
          onRemove={onRemove}
          onReset={onReset}
        />
      ) : null}
    </section>
  );
}

function RunActions({
  kit,
  run,
  outcome,
  error,
  confirming,
  removing,
  onRetry,
  onAskRemove,
  onCancelRemove,
  onRemove,
  onReset,
}: {
  kit: Kit;
  run: KitRun;
  outcome: 'ready' | 'partial' | 'none';
  // Why Remove Files was refused, said in its panel.
  error: string | null;
  confirming: boolean;
  removing: boolean;
  onRetry: () => void;
  onAskRemove: () => void;
  onCancelRemove: () => void;
  onRemove: () => void;
  onReset: () => void;
}) {
  // Cancel (or Escape) takes the panel away, and focus goes back to Remove Files as it returns.
  const refocus = useRef(false);
  const row = 'mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center';
  if (outcome === 'ready')
    return (
      <div className={row}>
        <a href={explorerPath({ kind: 'folder', id: run.folderId })} className={PRIMARY}>
          Open Folder
        </a>
        <button type="button" onClick={onReset} className={SECONDARY}>
          Start Another
        </button>
      </div>
    );
  if (confirming || removing)
    return (
      <ConfirmRemove
        kit={kit}
        run={run}
        error={error}
        removing={removing}
        onCancel={() => {
          refocus.current = true;
          onCancelRemove();
        }}
        onRemove={onRemove}
      />
    );
  return (
    <div className={row}>
      <button type="button" onClick={onRetry} className={PRIMARY}>
        {outcome === 'none' ? 'Try Again' : 'Retry'}
      </button>
      {outcome === 'partial' ? (
        <button
          type="button"
          onClick={onAskRemove}
          className={SECONDARY}
          ref={(el) => {
            if (el && refocus.current) {
              refocus.current = false;
              el.focus();
            }
          }}
        >
          Remove Files
        </button>
      ) : null}
    </div>
  );
}

const PRIMARY = `${BUTTON.primary} relative touch-target-y min-h-11 px-6 py-2.5 text-center`;
const SECONDARY = `${BUTTON.secondary} relative touch-target-y min-h-11 py-2.5 text-center`;

// Remove Files' question, in place of the actions row (site.md "Remove Files asks once, in place"): a quiet panel,
// never red, its Delete the site's primary button and never the default. Opening focuses its heading, so Enter
// presses nothing; Escape cancels. While deleting, Delete keeps focus as busy, Cancel waits, and a bar runs along
// the foot (one request, so no count).
function ConfirmRemove({
  kit,
  run,
  error,
  removing,
  onCancel,
  onRemove,
}: {
  kit: Kit;
  run: KitRun;
  error: string | null;
  removing: boolean;
  onCancel: () => void;
  onRemove: () => void;
}) {
  const headingId = useId();
  const whatId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const parts = madeParts(kit, run);
  const words = removeWords(
    parts.map((p) => p.name),
    run.connections.made,
  );
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || removing) return;
    e.preventDefault();
    onCancel();
  };
  return (
    <div
      role="group"
      aria-labelledby={headingId}
      aria-describedby={whatId}
      onKeyDown={onKeyDown}
      data-kit-confirm=""
      className="relative mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-4 transition-shadow duration-micro has-[h3:focus-visible]:ring-2 has-[h3:focus-visible]:ring-sky-600 motion-safe:animate-[kit-confirm-in_200ms_cubic-bezier(.16,1,.3,1)] dark:border-slate-700 dark:bg-slate-800/50 dark:has-[h3:focus-visible]:ring-sky-400"
    >
      <span
        aria-hidden
        className="flex size-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30"
      >
        <BinGlyph />
      </span>
      <div className="min-w-0">
        <h3
          ref={heading}
          id={headingId}
          tabIndex={-1}
          className="text-sm leading-6 font-semibold text-slate-900 outline-none dark:text-white"
        >
          {removing ? words.busy : words.ask}
        </h3>
        <p id={whatId} className="mt-0.5 text-sm text-pretty text-slate-600 dark:text-slate-300">
          {words.what}{' '}
          <strong className="font-semibold text-slate-900 dark:text-white">
            This can’t be undone.
          </strong>
        </p>
        {error ? (
          <Callout tone="error" role="alert" className="mt-3">
            {error}
          </Callout>
        ) : null}
      </div>
      <div className="col-span-2 mt-4 flex flex-col gap-3 sm:col-span-1 sm:col-start-2 sm:flex-row sm:items-center sm:justify-between">
        <ul
          aria-label="Files to delete"
          className={`flex min-w-0 flex-wrap gap-1.5 transition-opacity duration-micro ${removing ? 'opacity-60' : ''}`}
        >
          {parts.map((part) => (
            <li
              key={part.slot}
              className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <BrandMark app={part.app} className="size-3.5 shrink-0" />
              <span className="truncate">{part.name}</span>
            </li>
          ))}
        </ul>
        <div className="flex gap-2 sm:shrink-0">
          <button
            type="button"
            onClick={onCancel}
            disabled={removing}
            className={`${SECONDARY} flex-1 sm:flex-none`}
          >
            Cancel
          </button>
          <button
            type="button"
            // Busy rather than disabled, so focus stays on it while the files go.
            aria-disabled={removing || undefined}
            aria-busy={removing || undefined}
            onClick={() => {
              if (!removing) onRemove();
            }}
            className={`${BUTTON.primary} relative touch-target-y min-h-11 flex-1 gap-2 px-5 py-2.5 text-center sm:flex-none`}
          >
            {removing ? <Spinner size={14} /> : null}
            {removing ? 'Deleting…' : words.delete}
          </button>
        </div>
      </div>
      {removing ? (
        <span
          aria-hidden
          data-kit-busy-bar=""
          className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-slate-200 dark:bg-slate-700"
        >
          <span className="block h-full w-2/5 bg-slate-900 motion-safe:animate-[kit-busy-bar_1.2s_ease-in-out_infinite] motion-reduce:w-full motion-reduce:opacity-30 dark:bg-white" />
        </span>
      ) : null}
    </div>
  );
}
