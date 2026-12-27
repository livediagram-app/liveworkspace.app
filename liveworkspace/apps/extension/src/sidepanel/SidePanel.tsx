// The side panel (extension.md "Side panel"): a companion to the tab beside it. Beside one of the person's items it
// shows what waits for them there and its Activity; beside any other page, what it can do with the page and the
// person's work at a glance (calls, Inbox, Pinned, Jump Back In). Picking an item shows it here with its preview until
// Back. Drops from the page land on the item shown or on a pinned row, and Ask sits at the foot. It opens on the item
// the command bar or a hover card named (rpc.panelItem), or on Ask with the page as context (rpc.takeAsk).
import { useCallback, useEffect, useRef, useState } from 'react';
import { ASK_PENDING_KEY } from '../background/ask';
import type { AskContext } from '../shared/ask';
import type { Place, SendResult } from '../shared/places';
import type { ItemView } from '../shared/types';
import { WorkspaceIcon, Wordmark } from '../ui/AppIcon';
import { IconButton } from '../ui/Button';
import { TipButton } from '../ui/TipButton';
import { HelpClose } from '../ui/HelpClose';
import { HELP } from '../shared/help';
import { useLoad, useSession } from '../ui/hooks';
import { ArrowLeftIcon, CloseIcon, SearchIcon, SettingsIcon, UndoIcon } from '../ui/icons';
import { explorerUrl } from '../shared/env';
import { rpc } from '../ui/rpc';
import { Failed, SignedOut } from '../ui/SignedOut';
import { useAppearance } from '../ui/theme';
import { AskDock } from './AskDock';
import { ItemPane } from './ItemPane';
import { readPageContext } from './page';
import { Overview } from './Overview';
import { useItemMenu } from '../ui/ItemMenu';
import { useTabContext } from './useTabContext';
import { Switcher } from './Switcher';
import { useAsk } from './useAsk';
import { useDropSend, type Sent } from './useDropSend';

/** The key the background leaves an item to open under (background/open.ts). */
const PANEL_ITEM_KEY = 'panelItem';
const TOAST_MS = 6000;

/** The panel's own window: what is left for another window's panel is not this one's to take. */
const ownWindow = () =>
  chrome.windows.getCurrent().then(
    (w) => w.id,
    () => undefined,
  );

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
  // Another account signed in on the website while the panel stood open: a new panel, never the last one's Ask.
  return <Panel key={session.sub} appearance={appearance} />;
}

function Panel({ appearance }: { appearance: 'light' | 'dark' }) {
  const pinsRead = useLoad(() => rpc.pins(), [], 'pins');
  // Pins changed here show at once; the index's list again after a failure.
  const [pinsHere, setPinsHere] = useState<ItemView[] | null>(null);
  const pins = pinsHere ?? pinsRead.data ?? [];

  const tab = useTabContext();
  const [picked, setPicked] = useState<ItemView | null>(null);
  // The item open in the tab beside the panel, as the index has it.
  const tabItem = useLoad<ItemView | null>(
    () => (tab.kind === 'item' ? rpc.item({ id: tab.id }) : Promise.resolve(null)),
    [tab.kind === 'item' ? tab.id : null],
  );
  // Only the item of the tab beside the panel now: while another tab's is read, or when it can't be, the last one's
  // is still held, and a drop would land on it.
  const inTab = !picked && tab.kind === 'item' && tabItem.data?.id === tab.id ? tabItem.data : null;
  const selected = picked ?? inTab;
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
    const held = await rpc.takeAsk({ windowId: await ownWindow() }).catch(() => null);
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
      const id = await rpc.panelItem({ windowId: await ownWindow() }).catch(() => null);
      if (id) await showItem(id);
    };
    void Promise.all([takeItem(), latestTakeAsk.current()]);
    // Asked again while the panel is open: the background leaves the item or the question as the panel opens.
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

  const menu = useItemMenu({
    inPanel: true,
    onOpen: (item) => {
      setPicked(item);
      setExpanded(false);
    },
    pinned: new Set(pins.map((p) => p.id)),
    onPinned: (item, on) =>
      setPinsHere(on ? [...pins, item] : pins.filter((p) => p.id !== item.id)),
    onTrashed: (item) => {
      setPinsHere(pins.filter((p) => p.id !== item.id));
      if (picked?.id === item.id) setPicked(null);
    },
    // Back from the Trash: the pinned list is read again, since it may have been pinned.
    onRestored: () => {
      setPinsHere(null);
      pinsRead.reload();
    },
  });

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

  // The browser's own close where it has one (Chrome 141+), else the page closing itself.
  const closePanel = () => {
    const close = (chrome.sidePanel as { close?: (o: { windowId: number }) => Promise<void> })
      .close;
    if (close)
      void chrome.windows
        .getCurrent()
        .then((w) =>
          w.id === undefined
            ? window.close()
            : close({ windowId: w.id }).catch(() => window.close()),
        );
    else window.close();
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
      <header className="flex h-14 shrink-0 items-center gap-1 border-b border-slate-200 pr-1.5 pl-2 dark:border-slate-800">
        {picked ? (
          <IconButton label="Back" side="bottom" onClick={() => setPicked(null)}>
            <ArrowLeftIcon />
          </IconButton>
        ) : null}
        <button
          type="button"
          onClick={() => void rpc.open({ url: explorerUrl() })}
          aria-label="Open the liveworkspace Explorer"
          className="flex h-8 items-center gap-2 rounded-lg px-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <WorkspaceIcon size={18} />
          <Wordmark className="text-[13px]" />
        </button>
        <span className="flex-1" />
        <IconButton label="Find an Item" side="bottom" onClick={() => openSwitcher('open')}>
          <SearchIcon />
        </IconButton>
        <IconButton
          label="Settings"
          side="bottom"
          onClick={() => void chrome.runtime.openOptionsPage()}
        >
          <SettingsIcon />
        </IconButton>
        <HelpClose help={HELP.sidePanel} onClose={closePanel} side="bottom-end" />
      </header>

      {!expanded &&
        (selected ? (
          <ItemPane
            key={selected.id}
            item={selected}
            inTab={!picked}
            appearance={appearance}
            pinned={pins.some((p) => p.id === selected.id)}
            sending={sending === selected.id}
            onPin={(on) => void pin(selected, on)}
            onDrop={(data) => void send(selected, data)}
          />
        ) : tab.kind === 'item' && tabItem.loading ? (
          <div className="m-3.5 h-40 animate-shimmer rounded-xl bg-slate-100 dark:bg-slate-800" />
        ) : pinsRead.error ? (
          <Failed message="Your pinned items didn’t load." onRetry={pinsRead.reload} />
        ) : (
          <Overview
            context={tab}
            appearance={appearance}
            pins={pins}
            pinsLoading={pinsRead.loading}
            sending={sending}
            onPick={(item) => {
              setPicked(item);
              setExpanded(false);
            }}
            onDrop={(item, data) => void send(item, data)}
            onAddPin={() => openSwitcher('pin')}
            onItemMenu={menu.onContextMenu}
            onAskPage={() => {
              void addPage();
              setExpanded(true);
            }}
          />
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

      {menu.element}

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
