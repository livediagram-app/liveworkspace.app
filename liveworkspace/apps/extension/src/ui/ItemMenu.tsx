// The item menu (extension.md "Item menu"): a right-click (or the keyboard's menu key) on any item in the popup, the
// new tab or the side panel. Open, Open in Side Panel, Copy Link, Copy View Link and Copy Edit Link (a share link to
// hand someone, made if the item has none), Pin or Unpin, and Move to Trash, which asks once first and then offers Undo
// for a few seconds. A copy says so in place before the menu goes; a failure says what to do, never an internal name.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { ItemView } from '../shared/types';
import { failureText } from '../shared/rpc';
import { copyText } from './clipboard';
import { CheckIcon, LinkIcon, OpenIcon, PanelIcon, PeopleIcon, StarIcon, TrashIcon } from './icons';
import { rpc } from './rpc';

export type MenuAt = { x: number; y: number };

type Host = {
  /** Opens the item where this surface opens things (a tab, or the panel). */
  onOpen: (item: ItemView) => void;
  /** Ids pinned now, for Pin or Unpin; unknown means Pin. */
  pinned?: ReadonlySet<string>;
  onPinned?: (item: ItemView, on: boolean) => void;
  /** After a move to the Trash, so the list can drop it. */
  onTrashed?: (item: ItemView) => void;
  /** After Undo brings a trashed item back, so the list can show it again. */
  onRestored?: (item: ItemView) => void;
  /** Open in Side Panel is offered unless the menu is in the panel already. */
  inPanel?: boolean;
};

/** One menu for a surface: `open(item, at)` from a right-click, and the element to render. */
export function useItemMenu(host: Host) {
  const [shown, setShown] = useState<{ item: ItemView; at: MenuAt } | null>(null);
  const open = useCallback((item: ItemView, at: MenuAt) => setShown({ item, at }), []);
  const onContextMenu = useCallback(
    (item: ItemView) => (e: React.MouseEvent) => {
      e.preventDefault();
      // The keyboard's menu key fires at the corner; place the menu on the item instead.
      const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const keyed = e.clientX === 0 && e.clientY === 0;
      open(item, keyed ? { x: box.left + 12, y: box.top + 12 } : { x: e.clientX, y: e.clientY });
    },
    [open],
  );
  const element = shown ? (
    <ItemMenu key={shown.item.id} {...host} {...shown} onClose={() => setShown(null)} />
  ) : null;
  return { open, onContextMenu, element };
}

type Step =
  | { kind: 'menu' }
  | { kind: 'done'; message: string; undo?: () => Promise<void> }
  | { kind: 'confirm' }
  | { kind: 'error'; message: string };

const DONE_MS = 900;
/** How long Undo stays after a move to the Trash. */
export const UNDO_MS = 5000;
const EDGE = 8;

function ItemMenu({
  item,
  at,
  onOpen,
  pinned,
  onPinned,
  onTrashed,
  onRestored,
  inPanel = false,
  onClose,
}: Host & { item: ItemView; at: MenuAt; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState(at);
  const [step, setStep] = useState<Step>({ kind: 'menu' });
  const [busy, setBusy] = useState(false);
  const isPinned = pinned?.has(item.id) ?? false;

  // Kept inside the window: flipped up or left when it would run past an edge.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    const w = document.documentElement.clientWidth || window.innerWidth;
    const h = document.documentElement.clientHeight || window.innerHeight;
    setPlace({
      x: Math.max(EDGE, Math.min(at.x, w - width - EDGE)),
      y: at.y + height > h - EDGE ? Math.max(EDGE, at.y - height) : at.y,
    });
  }, [at, step.kind]);

  useEffect(() => {
    box.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('pointerdown', away, true);
    document.addEventListener('keydown', key, true);
    window.addEventListener('blur', onClose);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      document.removeEventListener('keydown', key, true);
      window.removeEventListener('blur', onClose);
    };
  }, [onClose]);

  useEffect(() => {
    if (step.kind !== 'done') return;
    const id = setTimeout(onClose, step.undo ? UNDO_MS : DONE_MS);
    return () => clearTimeout(id);
  }, [step, onClose]);

  const run = async (work: () => Promise<string | Step | null>) => {
    setBusy(true);
    try {
      const done = await work();
      if (typeof done === 'string') setStep({ kind: 'done', message: done });
      else if (done) setStep(done);
      else onClose();
    } catch (error) {
      setStep({ kind: 'error', message: failureText(error, 'That didn’t work. Try again.') });
    } finally {
      setBusy(false);
    }
  };

  const copyShare = (level: 'view' | 'edit') =>
    run(async () => {
      const url = await rpc.shareLink({ id: item.id, level });
      if (!(await copyText(url))) throw new Error('The link couldn’t be copied');
      return level === 'view' ? 'View link copied' : 'Edit link copied';
    });

  const onKey = (e: React.KeyboardEvent) => {
    const items = Array.from(
      box.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ?? [],
    );
    const at = items.indexOf(document.activeElement as HTMLElement);
    const go = (i: number) => items[(i + items.length) % items.length]?.focus();
    if (e.key === 'ArrowDown') go(at + 1);
    else if (e.key === 'ArrowUp') go(at - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(items.length - 1);
    else return;
    e.preventDefault();
  };

  return (
    <div
      ref={box}
      role="menu"
      aria-label={item.title}
      onKeyDown={onKey}
      onContextMenu={(e) => e.preventDefault()}
      style={{ left: place.x, top: place.y }}
      className="fixed z-50 w-[220px] animate-rise rounded-xl border border-slate-200 bg-white p-1 text-[13px] shadow-[0_16px_40px_-12px_rgba(15,23,42,0.4)] dark:border-slate-700 dark:bg-slate-900"
    >
      <p className="truncate px-2.5 pt-1.5 pb-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
        {item.title}
      </p>
      {step.kind === 'done' ? (
        <p
          role="status"
          className="flex items-center gap-2 px-2.5 py-2 font-semibold text-emerald-700 dark:text-emerald-400"
        >
          <CheckIcon size={14} />
          <span className="min-w-0 flex-1">{step.message}</span>
          {step.undo && (
            <button
              type="button"
              role="menuitem"
              disabled={busy}
              onClick={() => {
                const undo = step.undo;
                if (undo) void run(async () => (await undo(), 'Back where it was'));
              }}
              className="rounded-md px-2 py-0.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Undo
            </button>
          )}
        </p>
      ) : step.kind === 'confirm' ? (
        <div className="px-2.5 pt-1 pb-2">
          <p className="text-slate-700 dark:text-slate-200">
            Move it to the Trash? It can be restored from there.
          </p>
          <div className="mt-2 flex justify-end gap-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => setStep({ kind: 'menu' })}
              className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await rpc.trash({ id: item.id });
                  onTrashed?.(item);
                  return {
                    kind: 'done',
                    message: 'Moved to the Trash',
                    undo: async () => {
                      await rpc.restore({ id: item.id });
                      onRestored?.(item);
                    },
                  } satisfies Step;
                })
              }
              className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              Move to Trash
            </button>
          </div>
        </div>
      ) : (
        <>
          {step.kind === 'error' && (
            <p role="alert" className="px-2.5 pb-1 text-xs text-red-700 dark:text-red-400">
              {step.message}
            </p>
          )}
          <Entry icon={<OpenIcon />} onPick={() => (onOpen(item), onClose())}>
            Open
          </Entry>
          {!inPanel && (
            <Entry
              icon={<PanelIcon size={14} />}
              onPick={() =>
                void run(async () => (await rpc.openInPanel({ itemId: item.id }), null))
              }
            >
              Open in Side Panel
            </Entry>
          )}
          <Rule />
          <Entry
            icon={<LinkIcon />}
            onPick={() =>
              void run(async () => {
                if (!(await copyText(item.url))) throw new Error('The link couldn’t be copied');
                return 'Link copied';
              })
            }
          >
            Copy Link
          </Entry>
          <Entry icon={<PeopleIcon />} disabled={busy} onPick={() => void copyShare('view')}>
            Copy View Link
          </Entry>
          <Entry icon={<PeopleIcon />} disabled={busy} onPick={() => void copyShare('edit')}>
            Copy Edit Link
          </Entry>
          <Rule />
          <Entry
            icon={<StarIcon size={14} />}
            onPick={() =>
              void run(async () => {
                await rpc.pin({ id: item.id, on: !isPinned });
                onPinned?.(item, !isPinned);
                return isPinned ? 'Unpinned' : 'Pinned';
              })
            }
          >
            {isPinned ? 'Unpin' : 'Pin'}
          </Entry>
          <Rule />
          <Entry icon={<TrashIcon size={14} />} danger onPick={() => setStep({ kind: 'confirm' })}>
            Move to Trash
          </Entry>
        </>
      )}
    </div>
  );
}

function Entry({
  icon,
  danger = false,
  disabled = false,
  onPick,
  children,
}: {
  icon: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onPick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onPick}
      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left font-medium outline-none disabled:opacity-50 ${
        danger
          ? 'text-red-700 hover:bg-red-50 focus-visible:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50 dark:focus-visible:bg-red-950/50'
          : 'text-slate-800 hover:bg-slate-100 focus-visible:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800 dark:focus-visible:bg-slate-800'
      }`}
    >
      <span className="flex size-4 items-center justify-center opacity-80">{icon}</span>
      {children}
    </button>
  );
}

const Rule = () => (
  <div role="separator" className="mx-2 my-1 border-t border-slate-100 dark:border-slate-800" />
);
