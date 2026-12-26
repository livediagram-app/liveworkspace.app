// The new tab's dashboard panels (extension.md "New tab"), drawn as the Explorer's Home draws them: Continue and
// Pinned in the fixed top row, then Recent and Live Now among the widgets the person arranges.
import type { ReactNode } from 'react';
import { appNoun } from '../shared/apps';
import type { Appearance, ItemView } from '../shared/types';
import { AppIcon } from '../ui/AppIcon';
import { Avatar } from '../ui/Avatar';
import { Button, IconButton } from '../ui/Button';
import { liveLine } from '../ui/ItemCard';
import { explorerUrl } from '../shared/env';
import {
  ArrowIcon,
  ArrowRightIcon,
  ClockIcon,
  CloseIcon,
  HistoryIcon,
  LayersIcon,
  PlayIcon,
  RadioIcon,
  StarIcon,
} from '../ui/icons';
import { Preview } from '../ui/Preview';
import { rpc } from '../ui/rpc';
import { ago } from '../ui/time';
import { PINS_MAX, type LiveRow } from './sections';

export const PANEL =
  'rounded-2xl bg-white p-5 shadow-[0_0_0_1px_#e2e8f0,0_1px_2px_rgba(15,23,42,0.04)] dark:bg-slate-900 dark:shadow-[0_0_0_1px_#1e293b]';

// Each panel's mark: its glyph on a tile of its own colour, so the panels tell apart at a glance. Text on each tint
// is its 700 (300 in dark), well over 4.5:1.
const TONES = {
  sky: 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300',
  amber: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  indigo: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300',
  emerald: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  violet: 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
  rose: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
} as const;

/** A panel's header: its mark, its name, a count or note as a pill, and its action at the right, over a rule that
 *  runs the panel's full width. Every panel's is the same height, so headers beside each other line up. */
export function PanelHead({
  id,
  title,
  icon,
  tone,
  extra,
  action,
}: {
  id: string;
  title: string;
  icon: ReactNode;
  tone: keyof typeof TONES;
  extra?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="-mx-5 -mt-5 mb-4 flex h-[60px] items-center gap-3 border-b border-slate-100 px-5 dark:border-slate-800">
      <span
        aria-hidden="true"
        className={`flex size-8 shrink-0 items-center justify-center rounded-[10px] ${TONES[tone]}`}
      >
        {icon}
      </span>
      <h2 id={id} className="shrink-0 text-base font-extrabold tracking-[-0.01em]">
        {title}
      </h2>
      {extra && (
        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          {extra}
        </span>
      )}
      <span className="min-w-0 flex-1" />
      {action}
    </div>
  );
}

/** A header's action: a link in ink with an arrow, as the Explorer's See All. */
export function HeadLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-[13px] font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
    >
      {children}
      <ArrowIcon size={14} />
    </a>
  );
}

type Open = (item: ItemView) => void;
type Menu = (item: ItemView) => (e: React.MouseEvent) => void;

/** Who is in it now, or who edited it last; null when nobody else is about. */
function presence(item: ItemView): { names: string[]; text: string } | null {
  if (item.call) {
    const names = item.call.names;
    const [a, b] = names;
    const text =
      a && b ? `${a} and ${b} are here` : a ? `${a} is here` : `${item.call.people} in the call`;
    return { names, text };
  }
  if (item.editor) return { names: [item.editor], text: `${item.editor} edited it lately` };
  return null;
}

/** Continue: the one thing the person was last on. Its preview whole, at its own shape, on the left; on the right its
 *  app, name, when, what it holds and who is in it, set as one column, with Continue at the foot level with the
 *  preview's. The next few sit under them as small cards on a wide page. */
export function ContinuePanel({
  item,
  runners,
  appearance,
  onOpen,
  onMenu,
}: {
  item: ItemView;
  runners: ItemView[];
  appearance: Appearance;
  onOpen: Open;
  onMenu: Menu;
}) {
  const here = presence(item);
  return (
    <section aria-labelledby="newtab-continue" className={`${PANEL} flex flex-col`}>
      <PanelHead id="newtab-continue" title="Continue" icon={<PlayIcon />} tone="sky" />
      <div
        className="grid gap-5 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] sm:items-stretch"
        onContextMenu={onMenu(item)}
      >
        <button
          type="button"
          onClick={() => onOpen(item)}
          aria-label={`Open ${item.title}`}
          className="group relative block aspect-[16/10] self-start overflow-hidden rounded-xl bg-slate-50 shadow-[0_0_0_1px_#e2e8f0] transition-shadow hover:shadow-[0_0_0_1px_#94a3b8,0_12px_28px_-14px_rgba(15,23,42,0.4)] dark:bg-slate-800/60 dark:shadow-[0_0_0_1px_#334155]"
        >
          {/* The whole picture, never cropped: the item as it last looked. Its own height (self-start), never the row's:
              stretched to a taller details column, the 16:10 box would grow wider than its column. */}
          <Preview
            item={item}
            appearance={appearance}
            fit="contain"
            className="absolute! inset-0 bg-transparent!"
          />
        </button>
        <div className="flex min-w-0 flex-col">
          <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-slate-100 py-1 pr-2.5 pl-1.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <AppIcon app={item.app} size={16} />
            {appNoun(item.app)}
            <span className="font-normal text-slate-500 dark:text-slate-400">· {item.app}</span>
          </span>
          <h3 className="mt-3 line-clamp-2 text-2xl leading-tight font-extrabold tracking-[-0.02em]">
            {item.title}
          </h3>
          <ul className="mt-3 flex flex-col gap-1.5 text-[13px] text-slate-600 dark:text-slate-400">
            <li className="flex items-center gap-2">
              <ClockIcon />
              {item.openedAt ? `Opened ${ago(item.openedAt)}` : `Changed ${ago(item.updatedAt)}`}
            </li>
            {item.summary && (
              <li className="flex items-center gap-2">
                <LayersIcon />
                {item.summary}
              </li>
            )}
            {here && (
              <li className="flex items-center gap-2 font-medium text-emerald-700 dark:text-emerald-400">
                <span className="flex -space-x-1.5">
                  {here.names.slice(0, 3).map((n) => (
                    <Avatar key={n} name={n} size={18} ring="var(--lw-panel, #fff)" />
                  ))}
                </span>
                {here.text}
              </li>
            )}
          </ul>
          <div className="mt-auto pt-5">
            <Button tone="primary" size="lg" onClick={() => onOpen(item)}>
              Continue
              <ArrowRightIcon size={16} />
            </Button>
          </div>
        </div>
      </div>
      {runners.length > 0 && (
        <div className="mt-5 hidden border-t border-slate-100 pt-4 min-[72rem]:block dark:border-slate-800">
          <h4 className="mb-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
            Before that
          </h4>
          <ul className="grid grid-cols-3 gap-3">
            {runners.map((r) => (
              <li key={r.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => onOpen(r)}
                  onContextMenu={onMenu(r)}
                  className="flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Preview
                    item={r}
                    appearance={appearance}
                    className="h-10 w-14 shrink-0 rounded-md shadow-[0_0_0_1px_#e2e8f0] dark:shadow-[0_0_0_1px_#334155]"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold">{r.title}</span>
                    <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {appNoun(r.app)} · {ago(r.updatedAt)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** Pinned: up to six tiles, the empty places dashed, each tile unpinned from its corner. */
export function PinnedPanel({
  pins,
  loading,
  appearance,
  onOpen,
  onMenu,
  onUnpinned,
}: {
  pins: ItemView[];
  loading: boolean;
  appearance: Appearance;
  onOpen: Open;
  onMenu: Menu;
  onUnpinned: () => void;
}) {
  const empty = Math.max(0, PINS_MAX - pins.length);
  return (
    <section aria-labelledby="newtab-pinned" className={PANEL}>
      <PanelHead
        id="newtab-pinned"
        title="Pinned"
        icon={<StarIcon size={16} />}
        tone="amber"
        extra={loading ? null : `${pins.length} of ${PINS_MAX}`}
      />
      <ul className="grid grid-cols-3 gap-2.5">
        {pins.map((pin) => (
          <li key={pin.id} className="group relative min-w-0" onContextMenu={onMenu(pin)}>
            <button
              type="button"
              onClick={() => onOpen(pin)}
              aria-label={pin.title}
              className="block w-full overflow-hidden rounded-xl text-left shadow-[0_0_0_1px_#e2e8f0] hover:shadow-[0_0_0_1px_#94a3b8] dark:shadow-[0_0_0_1px_#334155]"
            >
              <span className="relative block">
                <Preview item={pin} appearance={appearance} className="h-[76px]" />
                {(pin.call || pin.editor) && (
                  <span className="absolute bottom-1.5 left-1.5 rounded-full bg-red-600 px-1.5 py-px text-[10px] font-bold text-white">
                    {pin.call ? `${pin.call.people} in the call` : 'Live'}
                  </span>
                )}
              </span>
              <span className="flex items-center gap-1.5 px-2 py-1.5">
                <AppIcon app={pin.app} size={14} />
                <span className="truncate text-xs font-semibold">{pin.title}</span>
              </span>
            </button>
            <span className="absolute top-1 right-1 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
              <IconButton
                label={`Unpin ${pin.title}`}
                className="size-6! rounded-md bg-white/95 text-slate-700 shadow-sm dark:bg-slate-900/95 dark:text-slate-200"
                onClick={() => void rpc.pin({ id: pin.id, on: false }).then(onUnpinned)}
              >
                <CloseIcon size={12} />
              </IconButton>
            </span>
          </li>
        ))}
        {Array.from({ length: empty }, (_, i) =>
          loading ? (
            <li
              key={`l${i}`}
              className="h-[106px] animate-shimmer rounded-xl bg-slate-100 dark:bg-slate-800"
            />
          ) : (
            <li
              key={`e${i}`}
              className="flex h-[106px] items-center justify-center rounded-xl border border-dashed border-slate-300 px-2 text-center text-[11px] leading-snug text-slate-500 dark:border-slate-700 dark:text-slate-400"
            >
              {i === 0 && pins.length === 0 ? (
                <span className="flex flex-col items-center gap-1">
                  <StarIcon />
                  Pin from any item’s menu
                </span>
              ) : (
                'Pin from any item’s menu'
              )}
            </li>
          ),
        )}
      </ul>
    </section>
  );
}

/** Recent: preview cards in the main column, rows in the side one. */
export function RecentPanel({
  items,
  wide,
  appearance,
  onOpen,
  onMenu,
}: {
  items: ItemView[];
  wide: boolean;
  appearance: Appearance;
  onOpen: Open;
  onMenu: Menu;
}) {
  return (
    <section aria-labelledby="newtab-recent" className={PANEL}>
      <PanelHead
        id="newtab-recent"
        title="Recent"
        icon={<HistoryIcon />}
        tone="indigo"
        action={<HeadLink href={`${explorerUrl()}/recent`}>See All</HeadLink>}
      />
      {wide ? (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3">
          {items.map((item) => (
            <li key={item.id} className="min-w-0">
              <button
                type="button"
                onClick={() => onOpen(item)}
                onContextMenu={onMenu(item)}
                className="group block w-full overflow-hidden rounded-xl text-left shadow-[0_0_0_1px_#e2e8f0] transition-shadow hover:shadow-[0_0_0_1px_#cbd5e1,0_8px_22px_-10px_rgba(15,23,42,0.35)] dark:shadow-[0_0_0_1px_#334155]"
              >
                <Preview item={item} appearance={appearance} className="h-[124px]" />
                <ItemWords item={item} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <ul>
          {items.slice(0, 6).map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onOpen(item)}
                onContextMenu={onMenu(item)}
                className="flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Preview
                  item={item}
                  appearance={appearance}
                  className="h-9 w-12 shrink-0 rounded-md"
                />
                <ItemWords item={item} bare />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ItemWords({ item, bare = false }: { item: ItemView; bare?: boolean }) {
  const line = liveLine(item);
  return (
    <span className={`flex min-w-0 flex-1 items-center gap-2 ${bare ? '' : 'px-2.5 py-2'}`}>
      {!bare && <AppIcon app={item.app} size={18} />}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-semibold group-hover:underline">
          {item.title}
        </span>
        <span
          className={`block truncate text-[11px] ${line.live ? 'font-medium text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`}
        >
          {line.text}
        </span>
      </span>
    </span>
  );
}

/** Live Now: calls on now with Join, then what someone else edited in the past hour. Two columns when wide. */
export function LivePanel({
  rows,
  wide,
  onOpen,
}: {
  rows: LiveRow[];
  wide: boolean;
  onOpen: Open;
}) {
  return (
    <section aria-labelledby="newtab-live" className={PANEL}>
      <PanelHead
        id="newtab-live"
        title="Live Now"
        icon={<RadioIcon />}
        tone="emerald"
        extra="Past hour"
      />
      <ul className={`grid gap-x-4 gap-y-1 ${wide ? 'sm:grid-cols-2' : ''}`}>
        {rows.map((row) =>
          row.kind === 'call' ? (
            <li key={row.call.itemId} className="flex items-center gap-2.5 py-1">
              <AppIcon app={row.call.app} size={28} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold">{row.call.title}</div>
                <div className="truncate text-xs text-slate-600 dark:text-slate-400">
                  {row.call.names.length
                    ? `${row.call.names.slice(0, 2).join(', ')} in the call`
                    : `${row.call.people} ${row.call.people === 1 ? 'person' : 'people'} in the call`}
                </div>
              </div>
              <Button
                tone="live"
                size="sm"
                onClick={() => void rpc.joinCall({ link: row.call.link })}
              >
                Join
              </Button>
            </li>
          ) : (
            <li key={row.item.id}>
              <button
                type="button"
                onClick={() => onOpen(row.item)}
                className="flex w-full items-center gap-2.5 rounded-lg py-1 text-left hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <AppIcon app={row.item.app} size={28} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{row.item.title}</span>
                  <span className="flex items-center gap-1.5 truncate text-xs text-slate-600 dark:text-slate-400">
                    <Avatar name={row.item.editor ?? '?'} size={16} />
                    {row.item.editor} edited {ago(row.item.updatedAt)}
                  </span>
                </span>
              </button>
            </li>
          ),
        )}
      </ul>
    </section>
  );
}
