'use client';

// A kit's run, the docked bar's card in place of the setup (liveworkspace/docs/specs/010-site/site.md "Start a
// Project"): a tile per part, two across from sm and one column on a phone, an odd last tile spanning the row (spinning
// while the index works, then made with Open, or not made), each the same size in every state, led by the part's own
// name (the project's is in the card's words and each Open's label), which wraps to two lines with a tooltip past
// that, a row for the connections, and what to do next:
// Open Folder and Start Another once ready; Retry and Remove Files when partly made, Remove asking once in
// place; Try Again alone when nothing was made. The outcome is read out politely.
import { Callout } from '@liveworkspace/ui/callout';
import type { ReactNode } from 'react';
import type { Kit, KitRun, Level } from '@liveworkspace/index-client';
import { BrandMark } from '@liveworkspace/brand';
import { explorerPath } from '@liveworkspace/explorer';
import { ACCOUNT_BUTTON as BUTTON } from '@liveworkspace/settings-ui';
import { lucideGlyph, Spinner, Tooltip } from '@liveworkspace/ui';
import { lucideCheck, lucideLink, lucideX } from '@liveworkspace/icons/lucide';
import { appItemHref } from '@/lib/explorer/host';
import { DOCK } from './KitSetup';
import { appName, connectionsLine, OUTCOME_TITLES, partLine, runOutcome } from './kit-words';
import type { KitPhase } from './useKitRun';

const CheckGlyph = lucideGlyph(lucideCheck, 14);
const CrossGlyph = lucideGlyph(lucideX, 14);
const LinkGlyph = lucideGlyph(lucideLink, 16);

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
  // While running, a retry's earlier parts stand as made; everything else spins.
  const run = running ? null : phase.run;
  const earlier = running ? phase.run : null;
  const outcome = run ? runOutcome(run) : null;
  const connections = connectionsLine(kit, level, run);
  const itemOf = (slot: string) =>
    (run ?? earlier)?.parts.find((p) => p.slot === slot)?.itemId ?? null;
  return (
    <section
      aria-labelledby="kit-run-title"
      aria-busy={running || phase.kind === 'removing'}
      className={`${DOCK} p-4 sm:p-5`}
    >
      <div aria-live="polite">
        <h2
          id="kit-run-title"
          className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white"
        >
          {outcome ? OUTCOME_TITLES[outcome] : `Creating ${project}…`}
        </h2>
      </div>
      <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {kit.parts.map((part, i) => {
          const id = itemOf(part.slot);
          const state: RowState = id ? 'made' : running ? 'busy' : 'failed';
          const open = state === 'made' && id && !running;
          return (
            <Row
              key={part.slot}
              part
              wide={lastOfOdd(i, kit.parts.length)}
              icon={<BrandMark app={part.app} className="size-5" />}
              title={part.name}
              detail={
                state === 'failed' ? `Couldn’t be made in ${appName(part.app)}` : partLine(part.app)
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
          detail={connections.text}
          state={running ? 'busy' : connections.failed ? 'failed' : 'made'}
        />
      </ul>
      {error ? (
        <Callout tone="error" role="alert" className="mt-4">
          {error}
        </Callout>
      ) : null}
      {run ? (
        <RunActions
          run={run}
          outcome={outcome!}
          confirming={phase.kind === 'confirming'}
          removing={phase.kind === 'removing'}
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
  run,
  outcome,
  confirming,
  removing,
  onRetry,
  onAskRemove,
  onCancelRemove,
  onRemove,
  onReset,
}: {
  run: KitRun;
  outcome: 'ready' | 'partial' | 'none';
  confirming: boolean;
  removing: boolean;
  onRetry: () => void;
  onAskRemove: () => void;
  onCancelRemove: () => void;
  onRemove: () => void;
  onReset: () => void;
}) {
  const row = 'mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center';
  const primary = `${BUTTON.primary} relative touch-target-y min-h-11 px-6 py-2.5 text-center`;
  const secondary = `${BUTTON.secondary} relative touch-target-y min-h-11 py-2.5 text-center`;
  if (outcome === 'ready')
    return (
      <div className={row}>
        <a href={explorerPath({ kind: 'folder', id: run.folderId })} className={primary}>
          Open Folder
        </a>
        <button type="button" onClick={onReset} className={secondary}>
          Start Another
        </button>
      </div>
    );
  if (confirming || removing)
    return (
      <div
        role="group"
        aria-label="Delete what was made"
        className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-900/60 dark:bg-red-950/40"
      >
        <p className="text-sm font-medium text-red-900 dark:text-red-200">
          Delete the files this made? This can’t be undone.
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={onRemove}
            disabled={removing}
            className={`${BUTTON.danger} relative touch-target-y min-h-11 px-5 py-2.5`}
          >
            {removing ? 'Deleting…' : 'Delete Them'}
          </button>
          <button type="button" onClick={onCancelRemove} disabled={removing} className={secondary}>
            Cancel
          </button>
        </div>
      </div>
    );
  return (
    <div className={row}>
      <button type="button" onClick={onRetry} className={primary}>
        {outcome === 'none' ? 'Try Again' : 'Retry'}
      </button>
      {outcome === 'partial' ? (
        <button type="button" onClick={onAskRemove} className={secondary}>
          Remove Files
        </button>
      ) : null}
    </div>
  );
}
