// The person's Starred items as tabs along the top (extension.md "Side panel" "Pinned items"): each picks its item, and
// takes a drop from the page; the plus pins another through search.
import { useState } from 'react';
import type { ItemView } from '../shared/types';
import { AppIcon } from '../ui/AppIcon';
import { PlusIcon } from '../ui/icons';
import { TipButton } from '../ui/TipButton';
import { carriesSomething, KIND_OF_APP } from './drop';

/** A tab's short name: the first word or two of its title. */
export const shortTitle = (title: string) => {
  const words = title.trim().split(/\s+/);
  const short = words.slice(0, words[0] && words[0].length < 5 ? 2 : 1).join(' ');
  return short.length > 16 ? `${short.slice(0, 15)}…` : short || 'Untitled';
};

type Props = {
  pins: ItemView[];
  selected: string | null;
  sending: string | null;
  onPick: (item: ItemView) => void;
  onDrop: (item: ItemView, data: DataTransfer) => void;
  onAdd: () => void;
};

export function PinStrip({ pins, selected, sending, onPick, onDrop, onAdd }: Props) {
  const [over, setOver] = useState<string | null>(null);
  return (
    <nav
      aria-label="Pinned items"
      className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-100 px-3 py-2.5 dark:border-slate-800"
    >
      {pins.map((item) => {
        const takes = Boolean(KIND_OF_APP[item.app]);
        const active = item.id === selected;
        const target = over === item.id;
        return (
          <button
            key={item.id}
            type="button"
            aria-label={item.title}
            aria-pressed={active}
            onClick={() => onPick(item)}
            onDragOver={(e) => {
              if (!takes || !carriesSomething(e.dataTransfer.types)) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'copy';
              setOver(item.id);
            }}
            onDragLeave={() => setOver((o) => (o === item.id ? null : o))}
            onDrop={(e) => {
              if (!takes) return;
              e.preventDefault();
              e.stopPropagation();
              setOver(null);
              onDrop(item, e.dataTransfer);
            }}
            className={`flex h-9 shrink-0 items-center gap-1.5 rounded-[9px] border pr-2.5 pl-1.5 text-xs font-semibold transition-colors ${
              target
                ? 'border-2 border-dashed border-violet-600 bg-violet-50 text-violet-900 dark:border-violet-400 dark:bg-violet-950 dark:text-violet-100'
                : active
                  ? 'border-slate-900 bg-slate-100 text-slate-900 dark:border-slate-200 dark:bg-slate-800 dark:text-slate-50'
                  : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800'
            } ${sending === item.id ? 'animate-shimmer' : ''}`}
          >
            <AppIcon app={item.app} size={22} />
            {shortTitle(item.title)}
          </button>
        );
      })}
      <TipButton
        label="Pin an Item"
        side="bottom"
        onClick={onAdd}
        className="size-9! rounded-[9px]! border border-dashed border-slate-300 bg-white hover:border-slate-400 dark:border-slate-600 dark:bg-slate-900"
      >
        <PlusIcon />
      </TipButton>
    </nav>
  );
}
