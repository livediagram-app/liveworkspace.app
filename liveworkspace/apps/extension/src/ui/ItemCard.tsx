// One item as a card (a preview over its name) or a row (its mark beside its name): the popup's Jump Back In, the
// command bar's results, the new tab's grid.
import type { Appearance, ItemView } from '../shared/types';
import { appNoun } from '../shared/apps';
import { AppIcon } from './AppIcon';
import { Avatar } from './Avatar';
import { Preview } from './Preview';
import { ago } from './time';

export function liveLine(item: ItemView): { text: string; live: boolean } {
  if (item.call)
    return {
      text: `In a call · ${item.call.people} ${item.call.people === 1 ? 'person' : 'people'}`,
      live: true,
    };
  if (item.editor) return { text: `${item.editor} edited it lately`, live: true };
  return { text: `${appNoun(item.app)} · ${ago(item.updatedAt)}`, live: false };
}

type CardProps = {
  item: ItemView;
  appearance: Appearance;
  onOpen: (item: ItemView) => void;
  previewClass?: string;
  /** The popup's denser grid: a smaller mark and name under the preview. */
  compact?: boolean;
  /** A right-click: the item menu (ui/ItemMenu). */
  onContextMenu?: (e: React.MouseEvent) => void;
};

export function ItemCard({
  item,
  appearance,
  onOpen,
  previewClass = 'h-28',
  compact = false,
  onContextMenu,
}: CardProps) {
  const line = liveLine(item);
  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      onContextMenu={onContextMenu}
      className="group block w-full overflow-hidden rounded-xl border border-slate-200 bg-white text-left transition-shadow hover:shadow-[0_6px_20px_-8px_rgba(15,23,42,0.35)] dark:border-slate-700 dark:bg-slate-900"
    >
      <div className="relative">
        <Preview item={item} appearance={appearance} className={previewClass} />
        {(item.editor || item.call) && (
          <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-white/95 py-0.5 pr-2 pl-0.5 text-[11px] font-semibold text-slate-900 shadow-sm dark:bg-slate-900/95 dark:text-slate-100">
            <Avatar name={item.call?.names[0] ?? item.editor ?? '?'} size={18} />
            {item.call ? 'In a call' : 'Live'}
          </span>
        )}
      </div>
      <div
        className={`flex items-center border-t border-slate-100 dark:border-slate-800 ${compact ? 'gap-1.5 px-2 py-1.5' : 'gap-2 px-2.5 py-2'}`}
      >
        <AppIcon app={item.app} size={compact ? 16 : 20} />
        <div className="min-w-0 flex-1">
          <div
            className={`truncate font-semibold ${compact ? 'text-xs' : 'text-[13px]'} text-slate-900 group-hover:underline dark:text-slate-100`}
          >
            {item.title}
          </div>
          <div
            className={`truncate text-[11px] ${line.live ? 'font-medium text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`}
          >
            {line.text}
          </div>
        </div>
      </div>
    </button>
  );
}

type RowProps = {
  item: ItemView;
  selected?: boolean;
  onPick: (item: ItemView) => void;
  onHover?: (item: ItemView) => void;
  id?: string;
  onContextMenu?: (e: React.MouseEvent) => void;
};

export function ItemRow({ item, selected = false, onPick, onHover, id, onContextMenu }: RowProps) {
  const line = liveLine(item);
  return (
    <div
      id={id}
      role="option"
      aria-selected={selected}
      tabIndex={-1}
      onClick={() => onPick(item)}
      onContextMenu={onContextMenu}
      onMouseMove={() => onHover?.(item)}
      className={`flex items-center gap-3 rounded-lg px-2.5 py-2 ${selected ? 'bg-slate-100 dark:bg-slate-800' : ''}`}
    >
      <AppIcon app={item.app} size={28} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
          {item.title}
        </div>
        <div
          className={`truncate text-xs ${line.live ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`}
        >
          {line.text}
        </div>
      </div>
      <span className="text-[11px] text-slate-500 dark:text-slate-400">{appNoun(item.app)}</span>
    </div>
  );
}
