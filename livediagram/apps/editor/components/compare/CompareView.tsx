'use client';

// Compare Versions (docs/specs/013-workspace/compare-versions.md "The view"; blueprint CV5 to CV8, CV14, CV15, CV21,
// CV23): a screen over the editor with the From and To pickers, the picture with every change marked, and the change
// list beside it (a bottom sheet on a phone). Read-only: nothing here writes but Revert This Change, the changeset's
// own revert, for a session that may edit.
import { useDeferredValue, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { RevertResponse } from '@livediagram/api-schema';
import type { Tab } from '@livediagram/document';
import { Button, ConfirmPopover, HeaderCloseWell, Select } from '@liveworkspace/ui';
import { useAppearance } from '@/hooks/ui/useAppearance';
import { useExportArt, type ImageSource } from '@/hooks/ui/useExportArt';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { changeCount, compareEntries, type CompareEntry } from './compare-model';
import { comparePicture } from './compare-picture';
import { MARK_STYLES } from './compare-marks';
import { MarkGlyph } from './CompareMarks';
import { CompareStage, type CompareStageHandle } from './CompareStage';
import { NOW, pointKey, pointOfKey, type ComparePoint } from './compare-store';
import {
  usePointOptions,
  usePointRead,
  type PointOption,
  type PointRead,
  type PointsSource,
} from './useComparePoints';
import { readAt } from '@liveworkspace/workbench/lib/read-at';

export type CompareViewProps = {
  // The tab as the editor shows it now, live.
  tab: Tab;
  source: PointsSource | null;
  // Where the tab's photos are read from; none leaves their placeholders.
  images?: ImageSource | null;
  // From; null picks the newest point the tab has (CV6).
  from: ComparePoint | null;
  to?: ComparePoint;
  // May this session revert a change here (an Editor of the tab, not read-only)?
  canRevert: boolean;
  onRevert: (changesetId: string) => Promise<RevertResponse>;
  onReverted?: () => void;
  onClose: () => void;
};

const SHEET_CLOSED = 'max-md:h-[168px]';
const SHEET_OPEN = 'max-md:h-[60%]';

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** A row's title: its kind and label ("Square “Payment”"). */
export function entryTitle(entry: Pick<CompareEntry, 'kind' | 'label'>): string {
  return entry.label ? `${capital(entry.kind)} “${entry.label}”` : capital(entry.kind);
}

function KindBadge({ kind }: { kind: CompareEntry['kinds'][number] }) {
  const style = MARK_STYLES[kind];
  return (
    <span
      data-compare-row-badge={kind}
      role="img"
      aria-label={style.word}
      className={`inline-flex size-[18px] shrink-0 items-center justify-center rounded-full ${style.badge}`}
    >
      <svg viewBox="0 0 12 12" className="size-3" aria-hidden>
        <MarkGlyph kind={kind} colour="currentColor" />
      </svg>
    </span>
  );
}

function PointPicker({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly PointOption[];
  onChange: (key: string) => void;
}) {
  return (
    <label className="flex min-w-0 items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
      {label}
      <Select
        size="sm"
        value={value}
        onChange={(e) => onChange(e.currentTarget.value)}
        className="min-w-0 max-w-[16rem]"
        selectClassName="truncate"
      >
        {options.map((o) => (
          <option key={o.key} value={o.key}>
            {o.label}
          </option>
        ))}
      </Select>
    </label>
  );
}

function StageMessage({
  title,
  body,
  action,
}: {
  title: string;
  body?: string;
  action?: { label: string; run: () => void };
}) {
  return (
    <div
      role="status"
      className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center"
    >
      <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{title}</p>
      {body ? <p className="max-w-sm text-xs text-slate-600 dark:text-slate-300">{body}</p> : null}
      {action ? (
        <Button variant="secondary" size="sm" onClick={action.run} className="mt-1">
          {action.label}
        </Button>
      ) : null}
    </div>
  );
}

export function CompareView({
  tab,
  source,
  images = null,
  from: askedFrom,
  to: askedTo = NOW,
  canRevert,
  onRevert,
  onReverted,
  onClose,
}: CompareViewProps) {
  const titleId = useId();
  const listId = useId();
  const options = usePointOptions(source);
  const [fromKey, setFromKey] = useState<string | null>(askedFrom ? pointKey(askedFrom) : null);
  const [toKey, setToKey] = useState(pointKey(askedTo));
  // From the newest point once the list is read, when the entry point named none (CV6).
  const newest = options?.find((o) => o.key !== 'now')?.key ?? null;
  const fromChosen = fromKey ?? newest;
  const [pickedId, setSelectedId] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [cache] = useState(() => new Map<string, PointRead>());
  // A burst of edits to Now redraws once (CV4).
  const now = useDeferredValue(tab);
  const fromPoint = fromChosen ? pointOfKey(fromChosen) : NOW;
  const toPoint = pointOfKey(toKey);
  const fromRead = usePointRead(cache, source, fromPoint, now, attempt);
  const toRead = usePointRead(cache, source, toPoint, now, attempt);
  const same = fromChosen === toKey;
  const fromTab = fromRead.state === 'ready' ? fromRead.tab : null;
  const toTab = toRead.state === 'ready' ? toRead.tab : null;
  const entries = useMemo(
    () => (fromTab && toTab && !same ? compareEntries(fromTab, toTab) : []),
    [fromTab, toTab, same],
  );
  // A selection the pair on show no longer holds counts as none.
  const selectedId = pickedId && entries.some((e) => e.id === pickedId) ? pickedId : null;
  // Both versions' photos: a photo that was removed is drawn as a ghost.
  const bothTabs = useMemo(
    () =>
      fromTab && toTab ? { ...toTab, elements: [...fromTab.elements, ...toTab.elements] } : null,
    [fromTab, toTab],
  );
  const art = useExportArt(bothTabs, images);
  const { appearance } = useAppearance();
  const picture = useMemo(() => {
    if (!fromTab || !toTab) return null;
    const removed = new Set(entries.filter((e) => e.op === '-').map((e) => e.id));
    return readAt(art.iconsReady, () =>
      comparePicture(fromTab, toTab, removed, { appearance, images: art.images }),
    );
  }, [fromTab, toTab, entries, appearance, art]);

  // Options the pickers list: a point asked for but not (yet) among them still shows.
  const pickerOptions = useMemo(() => {
    const list = options ?? [];
    const extra = [fromChosen, toKey]
      .filter((k): k is string => !!k && !list.some((o) => o.key === k))
      .map((k) => ({ key: k, point: pointOfKey(k), label: 'Loading…', at: 0 }));
    return [...list, ...extra];
  }, [options, fromChosen, toKey]);

  const stage = useRef<CompareStageHandle>(null);
  const sheet = useRef<HTMLElement>(null);
  const select = (id: string) => {
    setSelectedId(id);
    const entry = entries.find((e) => e.id === id);
    if (entry?.box) stage.current?.centreOn(entry.box, sheet.current);
    document.getElementById(`${listId}-${id}`)?.scrollIntoView?.({ block: 'nearest' });
  };

  const onListKey = (e: KeyboardEvent<HTMLUListElement>) => {
    if (entries.length === 0) return;
    const at = entries.findIndex((x) => x.id === selectedId);
    const next =
      e.key === 'ArrowDown'
        ? Math.min(entries.length - 1, at + 1)
        : e.key === 'ArrowUp'
          ? Math.max(0, at < 0 ? 0 : at - 1)
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? entries.length - 1
              : null;
    if (next === null) return;
    e.preventDefault();
    select(entries[next]!.id);
  };

  // Revert This Change (CV8): From is a change, and this session may edit.
  const changeId = fromPoint.kind === 'change' ? fromPoint.id : null;
  const [confirmAt, setConfirmAt] = useState<HTMLElement | null>(null);
  const [reverting, setReverting] = useState(false);
  // What the last revert answered, shown while the change it answered for is still From.
  const [revertNote, setRevertNote] = useState<{ id: string; words: string } | null>(null);
  // Changes reverted from this view; with the list's own (a later changeset that reverted it), never reverted twice.
  const [revertedHere, setRevertedHere] = useState<ReadonlySet<string>>(() => new Set());
  const alreadyReverted =
    changeId !== null &&
    (revertedHere.has(changeId) ||
      !!options?.some((o) => o.point.kind === 'change' && o.point.id === changeId && o.reverted));
  const revert = async () => {
    if (!changeId || alreadyReverted || reverting) return;
    setConfirmAt(null);
    setReverting(true);
    setRevertNote(null);
    const note = (words: string) => setRevertNote({ id: changeId, words });
    try {
      const answer = await onRevert(changeId);
      setRevertedHere((done) => new Set(done).add(changeId));
      onReverted?.();
      note(
        answer.reverted === 0
          ? 'Nothing to revert: every element changed since.'
          : answer.kept.length > 0
            ? `Reverted. ${answer.kept.length} kept because they changed since.`
            : 'Reverted.',
      );
    } catch (err) {
      console.warn('[compare] revert-failed', {
        status: err && typeof err === 'object' && 'status' in err ? err.status : null,
      });
      note('Couldn’t revert this change. Try again.');
    } finally {
      setReverting(false);
    }
  };

  const failed = [fromRead, toRead].find(
    (r): r is Extract<PointRead, { state: 'failed' }> => r.state === 'failed',
  );
  const noPoints = options !== null && fromChosen === null;
  let body;
  if (noPoints)
    body = (
      <StageMessage
        title="Nothing to compare yet"
        body="A snapshot or a change by an agent gives this tab a version to compare with."
      />
    );
  else if (failed)
    body = (
      <StageMessage
        title="Couldn’t read this version"
        body={failed.message}
        action={{ label: 'Try Again', run: () => setAttempt((n) => n + 1) }}
      />
    );
  else if (!picture)
    body = (
      <div
        aria-busy
        data-compare-loading=""
        className="m-6 h-[calc(100%-3rem)] rounded-xl bg-slate-200/70 motion-safe:animate-pulse dark:bg-slate-800/70"
      />
    );
  else
    body = (
      <CompareStage
        ref={stage}
        picture={picture}
        entries={entries}
        selectedId={selectedId}
        label={`Tab ${tab.name}, ${changeCount(entries.length)}`}
      />
    );

  const ready = !!picture && !failed && !noPoints;
  return (
    <Dialog
      open
      onClose={onClose}
      titleId={titleId}
      size="3xl"
      phoneSheet={false}
      initialFocus="container"
      className="h-[calc(100dvh-2rem)] max-h-[calc(100dvh-2rem)] overflow-hidden sm:w-[calc(100vw-2rem)] sm:max-w-[calc(100vw-2rem)]"
    >
      <div
        data-compare-view=""
        className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800"
      >
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-sm font-semibold text-slate-900 dark:text-slate-50">
            Compare Versions
          </h2>
          <p className="truncate text-xs text-slate-600 dark:text-slate-300">{tab.name}</p>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2 max-md:order-last max-md:w-full">
          <PointPicker
            label="From"
            value={fromChosen ?? 'now'}
            options={pickerOptions}
            onChange={(k) => setFromKey(k)}
          />
          <span aria-hidden className="text-slate-500 dark:text-slate-400">
            →
          </span>
          <PointPicker
            label="To"
            value={toKey}
            options={pickerOptions}
            onChange={(k) => setToKey(k)}
          />
          <Button
            variant="ghost"
            size="sm"
            disabled={!fromChosen}
            onClick={() => {
              if (!fromChosen) return;
              setFromKey(toKey);
              setToKey(fromChosen);
            }}
          >
            Swap
          </Button>
        </div>
        <HeaderCloseWell
          help={<HelpArticleLink article="compareVersions" variant="header" />}
          onClose={onClose}
        />
      </div>
      <div className="relative flex min-h-0 flex-1">
        {/* On a phone the closed sheet sits under the picture, never over its zoom controls. */}
        <div className="min-h-0 min-w-0 flex-1 max-md:pb-[168px]">{body}</div>
        <aside
          ref={sheet}
          aria-label="Changes"
          data-compare-list=""
          data-open={sheetOpen || undefined}
          className={`flex flex-col border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 md:w-80 md:border-l max-md:absolute max-md:inset-x-0 max-md:bottom-0 max-md:rounded-t-2xl max-md:border-t max-md:shadow-2xl ${sheetOpen ? SHEET_OPEN : SHEET_CLOSED}`}
        >
          <button
            type="button"
            aria-expanded={sheetOpen}
            aria-controls={listId}
            onClick={() => setSheetOpen((o) => !o)}
            className="flex h-6 w-full shrink-0 items-center justify-center md:hidden"
          >
            <span aria-hidden className="h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-600" />
            <span className="sr-only">{sheetOpen ? 'Lower the changes' : 'Raise the changes'}</span>
          </button>
          <div className="flex shrink-0 flex-col gap-2 border-b border-slate-100 px-4 pb-3 pt-1 dark:border-slate-800 md:pt-3">
            <div className="flex items-center justify-between gap-2">
              <p
                aria-live="polite"
                className="text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                {ready
                  ? same || entries.length === 0
                    ? 'No differences'
                    : changeCount(entries.length)
                  : ' '}
              </p>
              {changeId && canRevert && ready ? (
                <Button
                  variant="secondary"
                  size="xs"
                  busy={reverting}
                  disabled={reverting || alreadyReverted}
                  onClick={(e) => setConfirmAt(e.currentTarget)}
                >
                  {reverting ? 'Reverting…' : alreadyReverted ? 'Reverted' : 'Revert This Change'}
                </Button>
              ) : null}
            </div>
            {revertNote && revertNote.id === changeId ? (
              <p role="status" className="text-xs text-slate-600 dark:text-slate-300">
                {revertNote.words}
              </p>
            ) : null}
          </div>
          <ul
            id={listId}
            role="listbox"
            aria-label="Changes"
            tabIndex={0}
            aria-activedescendant={selectedId ? `${listId}-${selectedId}` : undefined}
            onKeyDown={onListKey}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
          >
            {entries.map((entry) => {
              const selected = entry.id === selectedId;
              return (
                <li
                  key={entry.id}
                  id={`${listId}-${entry.id}`}
                  role="option"
                  aria-selected={selected}
                  data-compare-row={entry.id}
                  onClick={() => select(entry.id)}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-lg px-2.5 py-2 transition-colors duration-micro ${
                    selected
                      ? 'bg-brand-50 ring-1 ring-brand-300 dark:bg-brand-500/15 dark:ring-brand-500/40'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span className="mt-0.5 flex shrink-0 gap-1">
                    {entry.kinds.map((k) => (
                      <KindBadge key={k} kind={k} />
                    ))}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {entryTitle(entry)}
                    </span>
                    <span className="block truncate text-xs text-slate-600 dark:text-slate-300">
                      {entry.words.join(' · ')}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </aside>
      </div>
      {confirmAt ? (
        <ConfirmPopover
          anchor={confirmAt}
          message="Revert this change? Elements changed since stay as they are."
          confirmLabel="Revert"
          onConfirm={() => void revert()}
          onCancel={() => setConfirmAt(null)}
        />
      ) : null}
    </Dialog>
  );
}
