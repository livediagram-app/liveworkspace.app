// The side panel (extension.md "Side panel"): the person's Starred items as tabs, the selected one live, drops from the
// page onto it, and Ask at the foot. It opens on the item the command bar or a hover card named (rpc.panelItem), or on
// Ask with the page as context (rpc.takeAsk), and picks either up again while it stays open.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ASK_PENDING_KEY } from '../background/ask';
import type { AskContext } from '../shared/ask';
import type { Place, SendResult } from '../shared/places';
import type { ItemView } from '../shared/types';
import { WorkspaceIcon, Wordmark } from '../ui/AppIcon';
import { Button, IconButton } from '../ui/Button';
import { TipButton } from '../ui/TipButton';
import { useLoad, useSession } from '../ui/hooks';
import { ChevronDownIcon, CloseIcon, SearchIcon, SettingsIcon, UndoIcon } from '../ui/icons';
import { rpc } from '../ui/rpc';
import { Failed, SignedOut } from '../ui/SignedOut';
import { useAppearance } from '../ui/theme';
import { AskDock } from './AskDock';
import { ItemPane } from './ItemPane';
import { readPageContext } from './page';
import { PinStrip } from './PinStrip';
import { Switcher } from './Switcher';
import { useAsk } from './useAsk';
import { useDropSend, type Sent } from './useDropSend';

/** The key the background leaves an item to open under (background/open.ts). */
const PANEL_ITEM_KEY = 'panelItem';
const TOAST_MS = 6000;

type Toast = {
  message: string;
  tone: 'ok' | 'error';
  link?: string;
  undo?: { place: Place; undo: unknown };
};

export function SidePanel() {
  const appearance = useAppearance();
  const { session } = useSession();
  if (!session) return <div className="h-screen" aria-busy="true" />;
  if (!session.signedIn)
    return (
      <div className="flex h-screen items-center justify-center bg-white font-sans dark:bg-slate-950">
        <SignedOut compact />
      </div>
    );
  return <Panel appearance={appearance} />;
}

function Panel({ appearance }: { appearance: 'light' | 'dark' }) {
  const pinsRead = useLoad(() => rpc.pins(), []);
  // Pins changed here show at once; the index's list again after a failure.
  const [pinsHere, setPinsHere] = useState<ItemView[] | null>(null);
  const pins = pinsHere ?? pinsRead.data ?? [];

  const [picked, setPicked] = useState<ItemView | null>(null);
  // The first pin shows until the person picks, unless the panel was opened on an item.
  const selected = picked ?? pins[0] ?? null;
  const [switcher, setSwitcher] = useState<'open' | 'pin' | null>(null);
  const [recent, setRecent] = useState<ItemView[]>([]);
  const [toast, setToast] = useState<Toast | null>(null);

  const askState = useAsk();
  const [context, setContext] = useState<AskContext | null>(null);
  const [draft, setDraft] = useState('');
  const [expanded, setExpanded] = useState(false);

  const showItem = useCallback(async (id: string) => {
    const item = await rpc.item({ id }).catch(() => null);
    if (item) {
      setPicked(item);
      setExpanded(false);
    }
  }, []);

  const { ask } = askState;
  const takeAsk = useCallback(async () => {
    const held = await rpc.takeAsk().catch(() => null);
    if (!held) return;
    setContext(held.context ?? null);
    setExpanded(true);
    if (held.question?.trim()) ask(held.question, held.context ?? null);
  }, [ask]);
  // The listener below lives for the panel's life: it reaches the newest takeAsk, whose history is current.
  const latestTakeAsk = useRef(takeAsk);
  useEffect(() => {
    latestTakeAsk.current = takeAsk;
  }, [takeAsk]);

  useEffect(() => {
    const takeItem = async () => {
      const id = await rpc.panelItem().catch(() => null);
      if (id) await showItem(id);
    };
    void Promise.all([takeItem(), latestTakeAsk.current()]);
    // Asked again while the panel is open: the background leaves the item or the question, then opens the panel.
    const onChanged = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area !== 'session') return;
      if (changes[PANEL_ITEM_KEY]?.newValue) void takeItem();
      if (changes[ASK_PENDING_KEY]?.newValue) void latestTakeAsk.current();
    };
    chrome.storage.onChanged.addListener(onChanged);
    return () => chrome.storage.onChanged.removeListener(onChanged);
  }, [showItem]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(id);
  }, [toast]);

  const onSent = useCallback((sent: Sent) => {
    if ('error' in sent) return setToast({ message: sent.error, tone: 'error' });
    const { result, place }: { result: SendResult; place: Place } = sent;
    setToast({
      message: `Added to ${result.label}`,
      tone: 'ok',
      link: result.link,
      undo: result.undo ? { place, undo: result.undo } : undefined,
    });
  }, []);
  const { send, sending } = useDropSend(onSent);

  const pin = async (item: ItemView, on: boolean) => {
    const all = pins;
    setPinsHere(
      on
        ? all.some((p) => p.id === item.id)
          ? all
          : [...all, item]
        : all.filter((p) => p.id !== item.id),
    );
    await rpc.pin({ id: item.id, on }).catch(() => {
      setToast({
        message: on ? 'It couldn’t be pinned' : 'It couldn’t be unpinned',
        tone: 'error',
      });
      setPinsHere(null);
      pinsRead.reload();
    });
  };

  const openSwitcher = (mode: 'open' | 'pin') => {
    setSwitcher(mode);
    if (!recent.length)
      void rpc.home({}).then(
        (h) => setRecent(h.recent),
        () => undefined,
      );
  };

  const onSwitch = (item: ItemView) => {
    if (switcher === 'pin') void pin(item, true);
    setPicked(item);
    setExpanded(false);
    setSwitcher(null);
  };

  const addPage = async () => {
    const read = await readPageContext();
    if (read) setContext(read);
    else
      setToast({
        message: 'This page can’t be read. Open the command bar on it and choose Ask AI.',
        tone: 'error',
      });
  };

  const undo = async () => {
    if (!toast?.undo) return;
    const held = toast.undo;
    setToast({ message: 'Taking it back…', tone: 'ok' });
    await rpc.undoSend(held).then(
      () => setToast({ message: 'Removed', tone: 'ok' }),
      () => setToast({ message: 'It couldn’t be taken back', tone: 'error' }),
    );
  };

  return (
    <div className="relative flex h-screen flex-col bg-white font-sans text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="flex h-11 shrink-0 items-center gap-1.5 border-b border-slate-200 pr-2 pl-3 dark:border-slate-800">
        <button
          type="button"
          onClick={() => openSwitcher('open')}
          aria-label="liveworkspace: Find an Item"
          className="flex h-8 items-center gap-2 rounded-lg px-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <WorkspaceIcon size={18} />
          <Wordmark className="text-[13px]" />
          <ChevronDownIcon size={12} />
        </button>
        <span className="flex-1" />
        <IconButton label="Find an Item" onClick={() => openSwitcher('open')}>
          <SearchIcon />
        </IconButton>
        <IconButton label="Settings" onClick={() => void chrome.runtime.openOptionsPage()}>
          <SettingsIcon />
        </IconButton>
      </header>

      {pinsRead.error ? (
        <Failed message="Your pinned items didn’t load." onRetry={pinsRead.reload} />
      ) : (
        <PinStrip
          pins={pins}
          selected={selected?.id ?? null}
          sending={sending}
          onPick={(item) => {
            setPicked(item);
            setExpanded(false);
          }}
          onDrop={(item, data) => void send(item, data)}
          onAdd={() => openSwitcher('pin')}
        />
      )}

      {!expanded &&
        (selected ? (
          <ItemPane
            item={selected}
            appearance={appearance}
            pinned={pins.some((p) => p.id === selected.id)}
            sending={sending === selected.id}
            onPin={(on) => void pin(selected, on)}
            onDrop={(data) => void send(selected, data)}
          />
        ) : (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            {pinsRead.loading ? (
              <div className="h-40 w-full animate-shimmer rounded-xl bg-slate-100 dark:bg-slate-800" />
            ) : (
              <>
                <p className="max-w-64 text-sm text-slate-600 dark:text-slate-300">
                  Pin a plan, a page or a diagram to keep it beside every tab, and drop things from
                  the page onto it.
                </p>
                <Button tone="primary" onClick={() => openSwitcher('pin')}>
                  Pin an Item
                </Button>
              </>
            )}
          </div>
        ))}

      {toast && (
        <div
          role="status"
          className={`mx-3.5 mb-2 flex items-center gap-2 rounded-[10px] px-3 py-2 text-[13px] font-semibold animate-rise ${
            toast.tone === 'error'
              ? 'bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200'
              : 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100'
          }`}
        >
          <span className="min-w-0 flex-1 truncate">{toast.message}</span>
          {toast.link && (
            <button
              type="button"
              onClick={() => void rpc.open({ url: toast.link as string })}
              className="underline underline-offset-2"
            >
              Open
            </button>
          )}
          {toast.undo && (
            <button
              type="button"
              onClick={() => void undo()}
              className="inline-flex items-center gap-1 underline underline-offset-2"
            >
              <UndoIcon size={14} />
              Undo
            </button>
          )}
          <TipButton
            label="Dismiss"
            onClick={() => setToast(null)}
            className="size-6! text-current! hover:bg-black/5!"
          >
            <CloseIcon size={12} />
          </TipButton>
        </div>
      )}

      <AskDock
        turns={askState.turns}
        busy={askState.busy}
        context={context}
        expanded={expanded}
        draft={draft}
        onDraft={setDraft}
        onAsk={(q) => {
          ask(q, context);
          if (!selected) setExpanded(true);
        }}
        onAddPage={() => void addPage()}
        onRemoveContext={() => setContext(null)}
        onExpand={setExpanded}
        onClear={() => {
          askState.clear();
          setExpanded(false);
        }}
      />

      {switcher && (
        <Switcher
          mode={switcher}
          recent={recent}
          onPick={onSwitch}
          onClose={() => setSwitcher(null)}
        />
      )}
    </div>
  );
}
