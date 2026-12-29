'use client';

// Shape Libraries (livediagram's ShapeLibrariesPane): the person's libraries, newest first, each a card to rename,
// delete, or open to delete single shapes. One read on arrival from the host's store. A shape is drawn by the host's
// `renderShape` (drawing one takes the app's editor); without it each shows a plain tile of its proportions. Placed
// shapes are ordinary elements, so nothing here touches an item.

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ConfirmDialog, EmptyState, isComposingKey } from '@liveworkspace/ui';
import { ShapesIcon } from '../ui/library-icons';
import { TILE_GRID } from '../ui/classes';
import { focusNearby } from '../ui/InlineRenameInput';
import { isAbort } from '../data/errors';
import { PlainShapeTile } from './ShapePreview';
import type { LibraryShape, ShapeLibrariesHost, ShapeLibrary } from './types';
import { Callout } from '@liveworkspace/ui/callout';

/** How many shapes a closed card shows. */
const SHAPE_LIBRARY_CARD_PREVIEWS = 8;
const NAME_MAX = 120;

const titleOf = (shape: LibraryShape, index: number) => shape.title.trim() || `Shape ${index + 1}`;
const plural = (n: number) => `${n.toLocaleString('en-GB')} ${n === 1 ? 'shape' : 'shapes'}`;

const BUTTON =
  'rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 transition hover:border-brand-300 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-slate-700 dark:text-slate-300 dark:hover:text-brand-300';

type Loaded =
  { status: 'loading' } | { status: 'failed' } | { status: 'ready'; libraries: ShapeLibrary[] };

export function ShapeLibrariesPane({
  host,
  compact = false,
  emptyAction,
  onCount,
  quietEmpty = false,
}: {
  host: ShapeLibrariesHost;
  compact?: boolean;
  /** Under the empty state: the way to bring a library in (Import from draw.io). */
  emptyAction?: ReactNode;
  /** Told how many libraries there are once read. */
  onCount?: (count: number) => void;
  /** Empty, draws nothing: the page shows its own empty state. */
  quietEmpty?: boolean;
}) {
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' });
  const [version, setVersion] = useState(0);
  const [error, setError] = useState<string | null>(null);
  // How many times the libraries were read: a change that settles after a read it began before asks again, since that
  // answer may be from before it.
  const reads = useRef(0);
  useEffect(() => {
    const controller = new AbortController();
    reads.current += 1;
    host.list(controller.signal).then(
      (libraries) => !controller.signal.aborted && setLoaded({ status: 'ready', libraries }),
      (e: unknown) => {
        if (!isAbort(e)) setLoaded({ status: 'failed' });
      },
    );
    return () => controller.abort();
  }, [host, version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const count = loaded.status === 'ready' ? loaded.libraries.length : null;
  useEffect(() => {
    if (count !== null) onCount?.(count);
  }, [count, onCount]);
  // `next` is made from the library as it stands then, not as the card that asked drew it: a rename that answers after
  // a shape was deleted keeps the shape gone. Null: the library goes.
  const replace = (id: string, next: ((library: ShapeLibrary) => ShapeLibrary) | null) =>
    setLoaded((l) =>
      l.status === 'ready'
        ? {
            ...l,
            libraries: next
              ? l.libraries.map((x) => (x.id === id ? next(x) : x))
              : l.libraries.filter((x) => x.id !== id),
          }
        : l,
    );
  // Optimistic: the card changes at once, and a refusal re-reads the list and says so.
  const change = (id: string, next: Parameters<typeof replace>[1], run: () => Promise<void>) => {
    const before = reads.current;
    setError(null);
    replace(id, next);
    run().then(
      () => {
        if (reads.current !== before) reload();
      },
      () => {
        setError('That change didn’t save. Your libraries are as they were.');
        reload();
      },
    );
  };

  if (loaded.status === 'loading') {
    return (
      <div role="status" aria-label="Loading shape libraries" className="flex flex-col gap-3">
        {[0, 1].map((i) => (
          <div
            key={i}
            className="h-32 rounded-xl border border-slate-200 bg-slate-50 motion-safe:animate-pulse dark:border-slate-700 dark:bg-slate-900/40"
          />
        ))}
      </div>
    );
  }
  if (loaded.status === 'failed') {
    return (
      <div className="px-1 py-8 text-sm text-slate-600 dark:text-slate-300">
        <p>Couldn’t load your shape libraries.</p>
        <button type="button" onClick={reload} className={`mt-2 ${BUTTON}`}>
          Try Again
        </button>
      </div>
    );
  }
  if (loaded.libraries.length === 0) {
    if (quietEmpty) return null;
    return (
      <EmptyState
        compact={compact}
        icon={<ShapesIcon size={28} />}
        title="No shape libraries yet"
        description="Import a draw.io library and its shapes collect here."
      >
        {emptyAction}
      </EmptyState>
    );
  }
  return (
    <div className="flex flex-col gap-3" data-explorer-shape-libraries="">
      {error ? (
        <Callout tone="error" role="alert">
          {error}
        </Callout>
      ) : null}
      {loaded.libraries.map((library) => (
        <LibraryCard
          key={library.id}
          library={library}
          host={host}
          compact={compact}
          onRename={async (name) => {
            const before = reads.current;
            const done = await host.rename(library, name);
            if (done.ok) {
              replace(library.id, (l) => ({ ...l, name }));
              if (reads.current !== before) reload();
            }
            return done;
          }}
          onDelete={() => change(library.id, null, () => host.remove(library))}
          onDeleteShape={(shape) =>
            change(
              library.id,
              (l) => ({ ...l, items: l.items.filter((s) => s.id !== shape.id) }),
              () => host.removeShape(library, shape),
            )
          }
        />
      ))}
    </div>
  );
}

function LibraryCard({
  library,
  host,
  compact,
  onRename,
  onDelete,
  onDeleteShape,
}: {
  library: ShapeLibrary;
  host: ShapeLibrariesHost;
  compact: boolean;
  onRename: (name: string) => ReturnType<ShapeLibrariesHost['rename']>;
  onDelete: () => void;
  onDeleteShape: (shape: LibraryShape) => void;
}) {
  const [renaming, setRenaming] = useState(false);
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const headingId = `shape-library-${library.id}`;
  return (
    <article
      aria-labelledby={headingId}
      data-shape-library={library.id}
      className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center gap-2">
        {renaming ? (
          <RenameInput
            initial={library.name}
            label="Library name"
            max={host.nameMax ?? NAME_MAX}
            onRename={onRename}
            onDone={() => setRenaming(false)}
          />
        ) : null}
        <h3
          id={headingId}
          className={`min-w-0 flex-1 truncate text-sm font-semibold text-slate-800 dark:text-slate-100 ${renaming ? 'sr-only' : ''}`}
        >
          {library.name}
        </h3>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {plural(library.items.length)}
        </span>
      </div>
      {library.items.length > 0 ? (
        <ul className="mt-2 flex gap-2 overflow-hidden" aria-hidden>
          {library.items.slice(0, SHAPE_LIBRARY_CARD_PREVIEWS).map((shape) => (
            <li key={shape.id} data-testid="library-preview">
              <ShapeTile
                shape={shape}
                render={host.renderShape}
                className="h-10 w-14 rounded bg-white ring-1 ring-slate-200 dark:ring-slate-700"
              />
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-2 flex flex-wrap gap-1">
        <button
          type="button"
          aria-label={`Rename ${library.name}`}
          onClick={() => setRenaming(true)}
          className={BUTTON}
        >
          Rename
        </button>
        <button
          type="button"
          aria-label={`Delete ${library.name}`}
          onClick={() => setConfirming(true)}
          className={BUTTON}
        >
          Delete
        </button>
        {library.items.length > 0 ? (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            className={BUTTON}
          >
            {open ? 'Hide shapes' : 'Show shapes'}
          </button>
        ) : null}
      </div>
      {open ? (
        <ul
          aria-label={`Shapes in ${library.name}`}
          className={`mt-3 grid gap-2 ${compact ? 'grid-cols-4 @[38rem]:grid-cols-6' : TILE_GRID}`}
        >
          {library.items.map((shape, i) => (
            <li
              key={shape.id}
              className="flex flex-col items-center gap-1 rounded-lg border border-slate-100 p-2 dark:border-slate-800"
            >
              <ShapeTile
                shape={shape}
                render={host.renderShape}
                className="h-12 w-full rounded bg-white ring-1 ring-slate-200 dark:ring-slate-700"
              />
              <span className="w-full truncate text-center text-xs text-slate-600 dark:text-slate-300">
                {titleOf(shape, i)}
              </span>
              <button
                type="button"
                aria-label={`Delete ${titleOf(shape, i)}`}
                onClick={() => onDeleteShape(shape)}
                className={BUTTON}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {confirming ? (
        <ConfirmDialog
          open
          title="Delete This Shape Library?"
          message="Its shapes leave My shapes; anything that uses them keeps them."
          confirmLabel="Delete"
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            onDelete();
          }}
        />
      ) : null}
    </article>
  );
}

/** A shape drawn small by the host, or a plain tile in its proportions. */
function ShapeTile({
  shape,
  render,
  className,
}: {
  shape: LibraryShape;
  render?: (shape: LibraryShape) => ReactNode;
  className: string;
}) {
  return (
    <span className={`flex items-center justify-center overflow-hidden ${className}`}>
      {render ? render(shape) : <PlainShapeTile shape={shape} />}
    </span>
  );
}

// The name in place: Enter saves (an empty or unchanged name saves nothing), Escape or leaving the field cancels; a
// refused name keeps the field open with its reason. Shared by a space's Library items (SpaceLibraryItems).
export function RenameInput({
  max,
  onRename,
  onDone,
  initial,
  label,
}: {
  initial: string;
  label: string;
  max: number;
  onRename: (name: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  onDone: () => void;
}) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  // Ended from the keyboard: it goes to what stands beside the field, not the page's body (InlineRenameInput).
  const end = () => {
    if (field.current) focusNearby(field.current);
    onDone();
  };
  const save = async () => {
    if (saving) return;
    const next = name.trim();
    if (!next || next === initial) return end();
    setSaving(true);
    const done = await onRename(next).catch(() => ({
      ok: false as const,
      error: 'That name didn’t save. Try again.',
    }));
    setSaving(false);
    if (done.ok) end();
    else setError(done.error);
  };
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <input
        ref={field}
        aria-label={label}
        autoFocus
        value={name}
        maxLength={max}
        // Read only, never disabled, while it saves: a refused name keeps the keyboard in the field.
        readOnly={saving}
        onChange={(e) => {
          setName(e.target.value);
          setError(null);
        }}
        onKeyDown={(e) => {
          // Enter and Escape confirm or drop an input method's word first (design-principles.md).
          if (isComposingKey(e)) return;
          if (e.key === 'Enter') void save();
          if (e.key === 'Escape') end();
        }}
        onBlur={() => {
          if (!saving && !error) onDone();
        }}
        className="w-full rounded-md border border-slate-300 px-2 py-1 text-sm text-slate-800 focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
      />
      {error ? (
        <Callout tone="error" role="alert" className="mt-1">
          {error}
        </Callout>
      ) : null}
    </div>
  );
}
