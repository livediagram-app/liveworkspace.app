// Find an item to show in the panel, or to pin (extension.md "Side panel": "the plus pins another through search"): the
// Explorer's search as the person types; arrow keys move, Enter picks, Escape closes.
import { useEffect, useRef, useState } from 'react';
import { isComposingKey } from '@liveworkspace/ui/composing-key';
import type { ItemView } from '../shared/types';
import { HELP } from '../shared/help';
import { HelpClose } from '../ui/HelpClose';
import { useDebounced, useEnterWhenFound, useLoad } from '../ui/hooks';
import { SearchIcon } from '../ui/icons';
import { ItemRow } from '../ui/ItemCard';
import { rpc } from '../ui/rpc';
import { Failed } from '../ui/SignedOut';

type Props = {
  mode: 'open' | 'pin';
  recent: ItemView[];
  onPick: (item: ItemView) => void;
  onClose: () => void;
};

export function Switcher({ mode, recent, onPick, onClose }: Props) {
  const [query, setQuery] = useState('');
  const q = useDebounced(query, 140);
  const found = useLoad<ItemView[]>(
    () => (q.trim() ? rpc.search({ q }) : Promise.resolve([])),
    [q],
  );
  // A search that failed is never "nothing matches", nor the last one's matches.
  const failed = Boolean(query.trim() && found.error);
  const list = failed ? [] : query.trim() ? (found.data ?? []) : recent;
  const [at, setAt] = useState(0);
  const enter = useEnterWhenFound({ words: query, settled: q, loading: found.loading }, () => {
    if (list[0]) onPick(list[0]);
  });
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);

  const onKey = (e: React.KeyboardEvent) => {
    if (isComposingKey(e)) return;
    enter.drop();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setAt((i) => Math.min(i + 1, list.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setAt((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && query.trim() && enter.waiting) {
      e.preventDefault();
      enter.ask(null);
    } else if (e.key === 'Enter' && list[at]) {
      e.preventDefault();
      onPick(list[at]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  const label = mode === 'pin' ? 'Pin an item' : 'Find an item';
  return (
    <div
      role="dialog"
      aria-label={label}
      className="absolute inset-x-0 top-14 bottom-0 z-20 flex flex-col bg-white animate-rise dark:bg-slate-950"
    >
      <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-2.5 dark:border-slate-800">
        <label className="flex h-10 min-w-0 flex-1 items-center gap-2.5 rounded-[10px] border-[1.5px] border-slate-900 px-3 dark:border-slate-300">
          <SearchIcon />
          <input
            ref={input}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setAt(0);
            }}
            onKeyDown={onKey}
            role="combobox"
            aria-expanded={list.length > 0}
            aria-controls="switcher-results"
            aria-activedescendant={list[at] ? `switcher-${at}` : undefined}
            aria-label={label}
            placeholder={
              mode === 'pin'
                ? 'Search for an item to pin'
                : 'Search diagrams, plans, docs, designs and pages'
            }
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-500 dark:placeholder:text-slate-400"
          />
        </label>
        <HelpClose help={HELP.sidePanel} onClose={onClose} side="bottom-end" />
      </div>
      {!query.trim() && recent.length > 0 && (
        <p className="px-4 pt-3 pb-1 text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
          Recent
        </p>
      )}
      <div
        id="switcher-results"
        role="listbox"
        aria-label="Results"
        className="min-h-0 flex-1 overflow-y-auto px-2 pb-2"
      >
        {list.map((item, i) => (
          <ItemRow
            key={item.id}
            id={`switcher-${i}`}
            item={item}
            selected={i === at}
            onPick={onPick}
            onHover={() => setAt(i)}
          />
        ))}
        {failed && <Failed message="Your search didn’t go through." onRetry={found.reload} />}
        {query.trim() && !failed && !found.loading && list.length === 0 && (
          <p className="px-3 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Nothing matches “{query.trim()}”.
          </p>
        )}
      </div>
    </div>
  );
}
