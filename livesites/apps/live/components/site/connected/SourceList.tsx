'use client';
// Connect Content's list (docs/specs/050-connected-content/connected-content.md "Connect Content"): the person's
// items of the kind's app through the index's own list and search, each a row with the app's logo, its name and what
// it holds. A listbox: arrow keys move, Enter or a press picks. Skeleton rows while it loads, the kind's empty state,
// and a failure in words with Try Again.
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { BrandMark } from '@liveworkspace/brand';
import { isComposingKey } from '@liveworkspace/ui';
import type { ConnectedSectionKind } from '@livesites/design/site';
import type { ListedSource } from '@liveworkspace/connected-content';
import { connectedApi, ConnectedError } from '@/lib/api/connected';
import { EMPTY, KIND_APP, LIST_LABEL, SEARCH_LABEL, appHome } from './connected-words';

type ListState =
  | { status: 'loading' }
  | { status: 'ready'; items: ListedSource[] }
  | { status: 'error'; message: string };
type Answer = { key: string; state: ListState };

const SEARCH_DELAY_MS = 250;

export function SourceList({
  kind,
  ownerId,
  picked,
  onPick,
}: {
  kind: ConnectedSectionKind;
  ownerId: string | null;
  picked: ListedSource | null;
  onPick: (item: ListedSource) => void;
}) {
  const [q, setQ] = useState('');
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [active, setActive] = useState(0);
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);

  // What the list shows answers this kind, these words and this attempt; anything older is still loading.
  const key = `${kind}\n${q}\n${attempt}`;
  const state: ListState = answer?.key === key ? answer.state : { status: 'loading' };
  useEffect(() => {
    if (!ownerId) return;
    const ctl = new AbortController();
    const timer = window.setTimeout(
      () => {
        connectedApi.items(ownerId, kind, q, ctl.signal).then(
          (items) => {
            setAnswer({ key, state: { status: 'ready', items } });
            setActive(0);
          },
          (err: unknown) => {
            if (ctl.signal.aborted) return;
            setAnswer({
              key,
              state: {
                status: 'error',
                message:
                  err instanceof ConnectedError ? err.message : "Couldn't list them. Try again.",
              },
            });
          },
        );
      },
      q ? SEARCH_DELAY_MS : 0,
    );
    return () => {
      ctl.abort();
      window.clearTimeout(timer);
    };
  }, [ownerId, kind, q, key]);

  const items = state.status === 'ready' ? state.items : [];
  const onKey = (e: KeyboardEvent) => {
    // A key that confirms an input method's word is the input method's.
    if (isComposingKey(e.nativeEvent) || !items.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = (active + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length;
      setActive(next);
      listRef.current?.children[next]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const item = items[active];
      if (item) onPick(item);
    }
  };
  const empty = EMPTY[kind];
  const activeId = items[active] ? `${listId}-${active}` : undefined;

  return (
    <div className="flex flex-col gap-2">
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={onKey}
        aria-label={SEARCH_LABEL[kind]}
        aria-controls={listId}
        aria-activedescendant={activeId}
        placeholder={SEARCH_LABEL[kind]}
        className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/30 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400"
      />
      {state.status === 'loading' ? (
        <div role="status" aria-busy="true" aria-label="Loading" className="flex flex-col gap-1.5">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="flex h-14 items-center gap-3 rounded-xl border border-slate-100 px-3 dark:border-slate-800"
            >
              <span className="size-8 animate-pulse rounded-lg bg-slate-100 motion-reduce:animate-none dark:bg-slate-800" />
              <span className="flex flex-1 flex-col gap-1.5">
                <span className="h-3 w-1/2 animate-pulse rounded bg-slate-100 motion-reduce:animate-none dark:bg-slate-800" />
                <span className="h-2.5 w-1/3 animate-pulse rounded bg-slate-100 motion-reduce:animate-none dark:bg-slate-800" />
              </span>
            </div>
          ))}
        </div>
      ) : state.status === 'error' ? (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-100"
        >
          <p>{state.message}</p>
          <button
            type="button"
            onClick={() => setAttempt((n) => n + 1)}
            className="mt-2 cursor-pointer font-semibold text-amber-900 underline-offset-2 hover:underline dark:text-amber-100"
          >
            Try Again
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 px-4 py-5 text-center dark:border-slate-700">
          {q.trim() ? (
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Nothing matches “{q.trim()}”.
            </p>
          ) : (
            <>
              <BrandMark app={KIND_APP[kind]} className="mx-auto mb-2 size-7" />
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {empty.title}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{empty.line}</p>
              <a
                href={appHome(kind)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex h-9 items-center rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                {empty.action}
              </a>
            </>
          )}
        </div>
      ) : (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={LIST_LABEL[kind]}
          className="flex max-h-72 flex-col gap-1 overflow-y-auto overscroll-contain"
        >
          {items.map((item, i) => {
            const on = picked?.itemId === item.itemId && !!picked.folder === !!item.folder;
            return (
              <li
                key={`${item.itemId}:${item.folder ? 'f' : 'i'}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={on}
                onClick={() => onPick(item)}
                onMouseEnter={() => setActive(i)}
                className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 transition-colors duration-micro ${
                  on
                    ? 'border-cyan-600 bg-cyan-50 dark:border-cyan-500 dark:bg-cyan-950/60'
                    : `border-slate-200 dark:border-slate-700 ${i === active ? 'bg-slate-50 dark:bg-slate-800/70' : ''}`
                }`}
              >
                <span
                  aria-hidden
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"
                >
                  <BrandMark app={item.app} className="size-5" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {item.name}
                  </span>
                  <span className="truncate text-xs text-slate-600 dark:text-slate-400">
                    {item.detail}
                  </span>
                </span>
                {on ? (
                  <span className="text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                    Chosen
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
