'use client';
// Connect Content's list (docs/specs/050-connected-content/connected-content.md "Connect Content"): the person's
// items of the kind's app through the index's own list and search, each a row with the app's logo, its name and what
// it holds. A listbox: arrow keys move, Enter or a press picks. Skeleton rows while it loads, the kind's empty state,
// and a failure in words with Try Again.
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { BrandMark } from '@liveworkspace/brand';
import { CompactEmptyState, isComposingKey, NoMatches } from '@liveworkspace/ui';
import { SearchInput } from '@liveworkspace/ui/search-input';
import { Callout } from '@liveworkspace/ui/callout';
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
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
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
      {/* Nothing to search among (the kind's empty state): no search box at all. */}
      {!q && state.status === 'ready' && items.length === 0 ? null : (
        <SearchInput
          size="row"
          value={q}
          onChange={setQ}
          onKeyDown={onKey}
          ariaLabel={SEARCH_LABEL[kind]}
          placeholder={SEARCH_LABEL[kind]}
          clearAriaLabel="Clear Search"
          clearDescription="Show them all again."
          activeDescendantId={activeId}
        />
      )}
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
        <Callout
          tone="warning"
          size="md"
          role="alert"
          action={{ label: 'Try Again', onSelect: () => setAttempt((n) => n + 1) }}
        >
          {state.message}
        </Callout>
      ) : items.length === 0 ? (
        // The shared empty states, in the dashed well the list fills.
        <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
          {q.trim() ? (
            <NoMatches
              things={SEARCH_LABEL[kind].replace(/^Search /, '').toLowerCase()}
              query={q}
              onClear={() => setQ('')}
            />
          ) : (
            <CompactEmptyState
              size="small"
              icon={<BrandMark app={KIND_APP[kind]} className="size-7" />}
              title={empty.title}
              description={empty.line}
              action={
                <a
                  href={appHome(kind)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center rounded-lg border border-slate-200 px-3 text-[13px] font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <span className="text-optical-line">{empty.action}</span>
                </a>
              }
            />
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
