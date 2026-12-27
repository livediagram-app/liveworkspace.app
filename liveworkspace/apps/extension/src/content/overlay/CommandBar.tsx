// The command bar (extension.md "Command bar"): search every app from any page, a large live preview of the
// highlighted item, its actions (Insert Link Here, Open, In Side Panel, Copy Link), and what can be done with the
// page itself (Ask AI, Make a Card, Capture). Keyboard-first: one listbox of items then page actions.
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import type { Appearance, ItemView } from '../../shared/types';
import { AppIcon, WorkspaceIcon } from '../../ui/AppIcon';
import { Button, Kbd } from '../../ui/Button';
import { useDebounced, useEnterWhenFound, useLoad } from '../../ui/hooks';
import { ItemRow, liveLine } from '../../ui/ItemCard';
import { Preview } from '../../ui/Preview';
import { rpc } from '../../ui/rpc';
import { Failed, SignedOut } from '../../ui/SignedOut';
import { ago } from '../../ui/time';
import { copyText } from '../../ui/clipboard';
import {
  CaptureIcon,
  CheckIcon,
  CopyIcon,
  OpenIcon,
  PanelIcon,
  PlusIcon,
  SearchIcon,
  SparklesIcon,
} from './icons';
import { intentOf, modKey, moveIndex, trapTab } from './keys';
import { TipButton } from '../../ui/TipButton';
import { changeWords } from '../../shared/latest';

type PageAction = { id: 'ask' | 'card' | 'capture'; label: string; icon: ReactNode };

const PAGE_ACTIONS: PageAction[] = [
  { id: 'ask', label: 'Ask AI About This Page', icon: <SparklesIcon /> },
  { id: 'card', label: 'Make a Card From This Page', icon: <PlusIcon /> },
  { id: 'capture', label: 'Capture Part of This Page', icon: <CaptureIcon /> },
];

type Props = {
  appearance: Appearance;
  initialQuery?: string;
  /** Whether the page had a field focused: Enter inserts there, else it copies the link. */
  hasField: boolean;
  onClose: () => void;
  onInsert: (item: ItemView) => void;
  onAsk: () => void;
  onMakeCard: () => void;
  onCapture: () => void;
};

export function CommandBar({
  appearance,
  initialQuery = '',
  hasField,
  onClose,
  onInsert,
  onAsk,
  onMakeCard,
  onCapture,
}: Props) {
  const ids = useId();
  const [query, setQuery] = useState(initialQuery);
  const q = useDebounced(query.trim(), 140);
  const session = useLoad(() => rpc.session({}), []);
  const signedIn = session.data?.signedIn === true;
  const recent = useLoad(
    () => (signedIn ? rpc.home({}).then((h) => h.recent) : Promise.resolve([] as ItemView[])),
    [signedIn],
  );
  const found = useLoad(
    () => (signedIn && q ? rpc.search({ q }) : Promise.resolve([] as ItemView[])),
    [q, signedIn],
  );
  const list = q ? found : recent;
  const items = useMemo(() => list.data ?? [], [list.data]);
  const count = items.length + PAGE_ACTIONS.length;

  // The highlighted row, and the item the preview shows (the highlighted one, or the last item highlighted while a
  // page action is). Both start again at the top for each new list.
  const [pick, setPick] = useState({ list: items, active: 0, shown: 0 });
  const { active, shown } = pick.list === items ? pick : { active: 0, shown: 0 };
  const setActive = (i: number) =>
    setPick({ list: items, active: i, shown: i < items.length ? i : shown });

  const item = items[Math.min(shown, items.length - 1)] ?? null;
  const settledId = useDebounced(item?.id ?? null, 120);
  const latest = useLoad(
    () => (settledId ? rpc.latest({ id: settledId }) : Promise.resolve(null)),
    [settledId],
  );

  const dialog = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const listbox = useRef<HTMLDivElement>(null);
  useEffect(() => input.current?.focus(), []);

  const optionId = (i: number) => `${ids}-opt-${i}`;
  const highlight = (i: number) => {
    setActive(i);
    listbox.current?.querySelector(`[id="${optionId(i)}"]`)?.scrollIntoView?.({ block: 'nearest' });
  };

  const runAction = (id: PageAction['id']) =>
    id === 'ask' ? onAsk() : id === 'card' ? onMakeCard() : onCapture();

  const [copied, setCopied] = useState(false);
  const copy = async (target: ItemView) => {
    const ok = await copyText(target.url);
    setCopied(ok);
    if (ok) setTimeout(() => setCopied(false), 1600);
  };
  const open = (target: ItemView) => {
    void rpc.open({ url: target.url });
    onClose();
  };
  const inPanel = (target: ItemView) => {
    void rpc.openInPanel({ itemId: target.id });
    onClose();
  };

  const enter = useEnterWhenFound<'insert' | 'open'>(
    { words: query.trim(), settled: q, loading: session.loading || list.loading },
    (how) => {
      if (!items[0] || list.error) return;
      if (how === 'open') open(items[0]);
      else onInsert(items[0]);
    },
  );

  const onKeyDown = (e: KeyboardEvent) => {
    if (
      trapTab(
        e,
        dialog.current as HTMLElement,
        (dialog.current?.getRootNode() as ShadowRoot | null)?.activeElement ?? null,
      )
    )
      return;
    const intent = intentOf(e.nativeEvent);
    if (!intent) return;
    enter.drop();
    // Arrows and Enter belong to the listbox only while the search box has focus; elsewhere they act on that control.
    const inSearch = e.target === input.current;
    if (intent === 'close') {
      e.preventDefault();
      onClose();
      return;
    }
    if (!inSearch) return;
    if (intent === 'insert' || intent === 'open') {
      e.preventDefault();
      // The rows are still another search's: only a page action the person moved to is what they mean.
      if (enter.waiting && (active < items.length || active === 0)) {
        enter.ask(intent);
        return;
      }
      if (active >= items.length) {
        const action = PAGE_ACTIONS[active - items.length];
        if (action) runAction(action.id);
        return;
      }
      const target = items[active];
      if (!target) return;
      if (intent === 'open') open(target);
      else onInsert(target);
      return;
    }
    e.preventDefault();
    highlight(moveIndex(active, intent, count));
  };

  const signedOut =
    session.data?.signedIn === false ||
    session.error?.code === 'signed_out' ||
    list.error?.code === 'signed_out';
  const mod = modKey();

  return (
    <div
      className="pointer-events-auto fixed inset-0 flex items-start justify-center bg-slate-900/40 px-4 pt-[min(12vh,120px)]"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-label="Search liveworkspace"
        onKeyDown={onKeyDown}
        className="flex h-[min(560px,calc(100vh-64px))] w-[min(980px,100%)] animate-rise flex-col overflow-hidden rounded-2xl bg-white shadow-[0_40px_80px_-20px_rgba(15,23,42,0.55)] ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-white/10"
      >
        <div className="flex h-[60px] shrink-0 items-center gap-3 border-b border-slate-200 px-5 dark:border-slate-700/80">
          <WorkspaceIcon size={24} />
          <input
            ref={input}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            role="combobox"
            aria-expanded="true"
            aria-controls={`${ids}-list`}
            aria-activedescendant={count && !signedOut ? optionId(active) : undefined}
            aria-autocomplete="list"
            aria-label="Search every app"
            placeholder="Search diagrams, plans, docs, designs and pages"
            spellCheck={false}
            className="h-full min-w-0 flex-1 bg-transparent text-lg text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
          <span className="hidden items-center gap-1.5 text-xs text-slate-600 sm:inline-flex dark:text-slate-400">
            <SearchIcon size={14} />
            Searching every app
          </span>
          <Kbd>Esc</Kbd>
        </div>

        {session.loading && !session.data ? (
          <div className="flex-1" aria-busy="true" />
        ) : session.error && session.error.code !== 'signed_out' ? (
          <div className="flex flex-1 items-center justify-center">
            <Failed message="liveworkspace could not be reached." onRetry={session.reload} />
          </div>
        ) : signedOut ? (
          <div className="flex flex-1 items-center justify-center">
            <SignedOut compact />
          </div>
        ) : (
          <div className="flex min-h-0 flex-1">
            <div
              ref={listbox}
              id={`${ids}-list`}
              role="listbox"
              aria-label="Results and page actions"
              className="flex w-full min-w-0 flex-col gap-0.5 overflow-y-auto p-2.5 md:w-[430px] md:shrink-0 md:border-r md:border-slate-200 md:dark:border-slate-700/80"
            >
              <Heading>{q ? 'Items' : 'Jump Back In'}</Heading>
              {list.loading && !items.length ? (
                <Rows />
              ) : list.error ? (
                <Failed message="Your items could not load." onRetry={list.reload} />
              ) : !items.length ? (
                <p className="px-2.5 py-3 text-[13px] text-slate-600 dark:text-slate-400">
                  {q ? `Nothing matches “${q}”.` : 'Nothing opened lately.'}
                </p>
              ) : (
                items.map((it, i) => (
                  <ItemRow
                    key={it.id}
                    id={optionId(i)}
                    item={it}
                    selected={i === active}
                    onHover={() => highlight(i)}
                    onPick={() => (hasField ? onInsert(it) : open(it))}
                  />
                ))
              )}
              <Heading>On This Page</Heading>
              {PAGE_ACTIONS.map((action, n) => {
                const i = items.length + n;
                return (
                  <div
                    key={action.id}
                    id={optionId(i)}
                    role="option"
                    aria-selected={i === active}
                    tabIndex={-1}
                    onMouseMove={() => active !== i && setActive(i)}
                    onClick={() => runAction(action.id)}
                    className={`flex items-center gap-3 rounded-lg px-2.5 py-2 ${i === active ? 'bg-slate-100 dark:bg-slate-800' : ''}`}
                  >
                    <span className="flex size-7 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {action.icon}
                    </span>
                    <span className="flex-1 text-[13px] text-slate-900 dark:text-slate-100">
                      {action.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="hidden min-w-0 flex-1 flex-col gap-3.5 bg-slate-50 p-5 md:flex dark:bg-slate-950/60">
              {item ? (
                <>
                  <Preview
                    key={item.id}
                    item={item}
                    appearance={appearance}
                    fit="contain"
                    className="aspect-[16/10] w-full shrink-0 rounded-xl bg-white ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700"
                  />
                  <div className="flex min-w-0 items-center gap-2.5">
                    <AppIcon app={item.app} size={22} />
                    <span className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
                      {item.title}
                    </span>
                    <span className="flex-1" />
                    <LatestLine item={item} latest={latest.data ?? null} />
                  </div>
                  <div className="mt-auto flex flex-wrap gap-2">
                    {hasField ? (
                      <Button
                        tone="primary"
                        onClick={() => onInsert(item)}
                        className="h-[38px] px-4"
                      >
                        Insert Link Here
                        <span className="text-xs font-medium opacity-70">Enter</span>
                      </Button>
                    ) : (
                      <Button
                        tone="primary"
                        onClick={() => void copy(item)}
                        icon={copied ? <CheckIcon size={14} /> : <CopyIcon />}
                        className="h-[38px] px-4"
                      >
                        {copied ? 'Copied' : 'Copy Link'}
                        <span className="text-xs font-medium opacity-70">Enter</span>
                      </Button>
                    )}
                    <Button onClick={() => open(item)} icon={<OpenIcon />} className="h-[38px]">
                      Open
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {mod} Enter
                      </span>
                    </Button>
                    <Button onClick={() => inPanel(item)} icon={<PanelIcon />} className="h-[38px]">
                      In Side Panel
                    </Button>
                    {hasField && (
                      <TipButton
                        label={copied ? 'Copied' : 'Copy Link'}
                        onClick={() => void copy(item)}
                        className="size-[38px]! border border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900"
                      >
                        {copied ? <CheckIcon size={14} /> : <CopyIcon />}
                      </TipButton>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center text-[13px] text-slate-600 dark:text-slate-400">
                  <WorkspaceIcon size={32} />
                  <p className="max-w-64">
                    Type to find any diagram, plan, doc, design or page, then insert its link here.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Heading({ children }: { children: ReactNode }) {
  return (
    <div className="px-2.5 pt-2 pb-1.5 text-[11px] font-bold tracking-[0.06em] text-slate-500 uppercase dark:text-slate-400">
      {children}
    </div>
  );
}

function Rows() {
  return (
    <>
      {[0, 1, 2, 3].map((n) => (
        <div key={n} className="flex items-center gap-3 px-2.5 py-2" aria-hidden="true">
          <span className="size-7 animate-shimmer rounded-lg bg-slate-200 dark:bg-slate-700" />
          <span className="h-3 w-40 animate-shimmer rounded bg-slate-200 dark:bg-slate-700" />
        </div>
      ))}
    </>
  );
}

/** "Sam edited it · 6m ago", else the item's live line. */
function LatestLine({
  item,
  latest,
}: {
  item: ItemView;
  latest: { who: string | null; what: string; at: number } | null;
}) {
  const line = liveLine(item);
  const text = line.live || !latest ? line.text : `${changeWords(latest)} · ${ago(latest.at)}`;
  return (
    <span
      className={`shrink-0 truncate text-xs ${line.live ? 'font-medium text-emerald-700 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-400'}`}
    >
      {text}
    </span>
  );
}
