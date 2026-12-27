// The toolbar popup (extension.md "Toolbar popup"): search, then Jump Back In / Pinned / Inbox / Shared With Me with
// live previews, Live Now beside them while a call is on, and Capture, Open Side Panel and New File at the foot. The
// browser caps it at 800 by 600.
import { useEffect, useMemo, useRef, useState } from 'react';
import { isComposingKey } from '@liveworkspace/ui/composing-key';
import type { AppName } from '@liveworkspace/sites';
import type { ItemView } from '../shared/types';
import { explorerUrl } from '../shared/env';
import { readSettings, writeSettings } from '../shared/settings';
import { inScope, scopeName, teamForNew, type Scope } from '../shared/scope';
import { WorkspaceIcon, Wordmark } from '../ui/AppIcon';
import { Button, IconButton, Kbd } from '../ui/Button';
import { useDebounced, useEnterWhenFound, useLoad, useSession } from '../ui/hooks';
import { CaptureIcon, PanelIcon, SearchIcon, SettingsIcon } from '../ui/icons';
import { ItemCard, ItemRow } from '../ui/ItemCard';
import { useItemMenu } from '../ui/ItemMenu';
import { rpc } from '../ui/rpc';
import { Failed, SignedOut } from '../ui/SignedOut';
import { useAppearance } from '../ui/theme';
import { InboxList, useInbox } from './InboxList';
import { LiveNow } from './LiveNow';
import { NewMenu } from './NewMenu';
import { ResizeGrip, usePopupSize } from './size';
import { TeamSwitch } from './TeamSwitch';

type Tab = 'recent' | 'pinned' | 'inbox' | 'shared';
const TABS: { id: Tab; label: string }[] = [
  { id: 'recent', label: 'Jump Back In' },
  { id: 'pinned', label: 'Pinned' },
  { id: 'inbox', label: 'Inbox' },
  { id: 'shared', label: 'Shared With Me' },
];

const EMPTY: Record<Exclude<Tab, 'inbox'>, string> = {
  recent: 'Nothing opened lately.',
  pinned: 'Pin items in the Explorer and they show here.',
  shared: 'Nothing shared with you yet.',
};

/** The popup's own window, read as it opens: the side panel must open inside the click, with no await first. */
function useWindowId() {
  const [id, setId] = useState<number | undefined>();
  useEffect(() => {
    void chrome.windows.getCurrent().then((w) => setId(w.id));
  }, []);
  return id;
}

export function Popup() {
  const appearance = useAppearance();
  const { session } = useSession();
  const [team, setTeam] = useState<string | null>(null);
  const { size, save: resize } = usePopupSize();
  useEffect(() => {
    void readSettings().then((s) => setTeam(s.team));
  }, []);

  if (!session) return <div style={{ width: size.w, height: size.h }} aria-busy="true" />;
  if (!session.signedIn)
    return (
      <div className="w-[380px] font-sans">
        <SignedOut compact />
      </div>
    );

  const chooseTeam = (next: string | null) => {
    setTeam(next);
    void writeSettings({ team: next });
  };

  return (
    <div
      style={{ width: size.w, height: size.h }}
      className="relative flex flex-col bg-white font-sans text-slate-900 dark:bg-slate-950 dark:text-slate-100"
    >
      <Body
        key={session.sub}
        appearance={appearance}
        team={team}
        teams={session.teams}
        onTeam={chooseTeam}
      />
      <ResizeGrip side="left" size={size} onResize={resize} />
      <ResizeGrip side="right" size={size} onResize={resize} />
    </div>
  );
}

function Body({
  appearance,
  team,
  teams,
  onTeam,
}: {
  appearance: 'light' | 'dark';
  team: Scope;
  teams: { id: string; name: string }[];
  onTeam: (team: Scope) => void;
}) {
  const [tab, setTab] = useState<Tab>('recent');
  const [query, setQuery] = useState('');
  const q = useDebounced(query, 140);
  const windowId = useWindowId();
  const home = useLoad(() => rpc.home({ team }), [team], `home:${team ?? ''}`);
  const inbox = useInbox();
  const lists = useLoad<ItemView[]>(
    () => (tab === 'pinned' ? rpc.pins() : tab === 'shared' ? rpc.shared() : Promise.resolve([])),
    [tab],
    tab === 'recent' || tab === 'inbox' ? undefined : `list:${tab}`,
  );
  const results = useLoad<ItemView[]>(
    () => (q.trim() ? rpc.search({ q, team }) : Promise.resolve([])),
    [q, team],
  );
  const [pick, setPick] = useState({ q: '', i: 0 });
  // The highlight starts at the top for each new search.
  const selected = pick.q === q ? pick.i : 0;
  const setSelected = (next: number | ((i: number) => number)) =>
    setPick({ q, i: typeof next === 'function' ? next(selected) : next });
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);

  const items = useMemo(() => {
    if (tab === 'recent') return home.data?.recent ?? [];
    return (lists.data ?? []).filter((i) => inScope(i, team));
  }, [tab, home.data, lists.data, team]);

  const open = (item: ItemView) => {
    void rpc.open({ url: item.url });
    window.close();
  };
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const [pinsNow, setPinsNow] = useState<ReadonlySet<string> | null>(null);
  const pinned = pinsNow ?? new Set((home.data?.pins ?? []).map((p) => p.id));
  const shown = items.filter((i) => !gone.has(i.id));
  const menu = useItemMenu({
    onOpen: open,
    pinned,
    onPinned: (item, on) => {
      const next = new Set(pinned);
      if (on) next.add(item.id);
      else next.delete(item.id);
      setPinsNow(next);
      if (tab === 'pinned') lists.reload();
    },
    onTrashed: (item) => setGone((g) => new Set(g).add(item.id)),
    onRestored: (item) => setGone((g) => new Set([...g].filter((id) => id !== item.id))),
  });
  const make = (app: AppName) => {
    void rpc.newItem({ app, team: teamForNew(team) });
    window.close();
  };
  const openPanel = () => {
    // Opened here, inside the click: the browser refuses a side panel asked for after an await.
    if (windowId !== undefined) void chrome.sidePanel.open({ windowId }).then(() => window.close());
    else void rpc.openInPanel({}).then(() => window.close());
  };

  const searching = query.trim().length > 0;
  // A search that failed is never "nothing matches", nor the last one's matches.
  const found = results.error ? [] : (results.data ?? []);
  const enter = useEnterWhenFound({ words: query, settled: q, loading: results.loading }, () => {
    if (found[0]) open(found[0]);
  });
  const calls = home.data?.live ?? [];
  const unread = inbox.data?.count ?? 0;
  const loading = tab === 'recent' ? home.loading : lists.loading;
  const failed = tab === 'recent' ? home.error : lists.error;

  const onKey = (e: React.KeyboardEvent) => {
    if (!searching || isComposingKey(e)) return;
    enter.drop();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelected((s) => Math.min(s + 1, found.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelected((s) => Math.max(s - 1, 0));
    } else if (e.key === 'Enter' && enter.waiting) {
      e.preventDefault();
      enter.ask(null);
    } else if (e.key === 'Enter' && found[selected]) {
      e.preventDefault();
      open(found[selected]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setQuery('');
    }
  };

  return (
    <>
      <header className="flex items-center gap-2.5 px-4 pt-3.5 pb-2.5">
        <button
          type="button"
          aria-label="Open the liveworkspace Explorer"
          onClick={() => {
            void rpc.open({ url: explorerUrl() });
            window.close();
          }}
          className="-ml-1 flex items-center gap-2.5 rounded-lg py-1 pr-1.5 pl-1 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <WorkspaceIcon size={24} />
          <Wordmark className="text-base" />
        </button>
        <TeamSwitch team={team} teams={teams} onTeam={onTeam} />
        <span className="flex-1" />
        {home.data && home.data.editing > 0 && (
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            <span className="size-2 rounded-full bg-emerald-500" aria-hidden="true" />
            {home.data.editing} live now
          </span>
        )}
        <IconButton
          label="Settings"
          side="bottom-end"
          onClick={() => void chrome.runtime.openOptionsPage()}
        >
          <SettingsIcon />
        </IconButton>
      </header>

      <div className="px-4 pb-3">
        <label className="flex h-11 items-center gap-3 rounded-xl border-[1.5px] border-slate-900 px-3.5 shadow-[0_0_0_4px_rgba(148,163,184,0.25)] dark:border-slate-300">
          <SearchIcon />
          <input
            ref={input}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKey}
            role="combobox"
            aria-expanded={searching}
            aria-controls="popup-results"
            aria-activedescendant={
              searching && found[selected] ? `popup-result-${selected}` : undefined
            }
            aria-label="Search everything"
            placeholder="Search diagrams, plans, docs, designs, spaces and pages"
            className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-slate-500 dark:placeholder:text-slate-400"
          />
          <span className="hidden items-center gap-1 text-[11px] text-slate-500 sm:inline-flex dark:text-slate-400">
            <Kbd>Alt L</Kbd> on any page
          </span>
        </label>
      </div>

      {searching ? (
        <div
          id="popup-results"
          role="listbox"
          aria-label="Results"
          className="min-h-0 flex-1 overflow-y-auto px-3 pb-3"
        >
          {found.map((item, i) => (
            <ItemRow
              key={item.id}
              id={`popup-result-${i}`}
              item={item}
              selected={i === selected}
              onPick={open}
              onHover={() => setSelected(i)}
              onContextMenu={menu.onContextMenu(item)}
            />
          ))}
          {results.error && (
            <Failed message="Your search didn’t go through." onRetry={results.reload} />
          )}
          {!results.loading && !results.error && found.length === 0 && (
            <p className="px-3 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Nothing matches “{query.trim()}”.
            </p>
          )}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 gap-4 px-4">
          <section className="flex min-w-0 flex-1 flex-col" aria-label="Your items">
            <div
              role="tablist"
              className="mb-3 flex gap-4 border-b border-slate-200 dark:border-slate-800"
            >
              {TABS.map((t) => (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={tab === t.id}
                  onClick={() => setTab(t.id)}
                  className={`-mb-px inline-flex items-center gap-1.5 border-b-2 pt-1 pb-2 text-[13px] font-semibold transition-colors ${
                    tab === t.id
                      ? 'border-slate-900 text-slate-900 dark:border-slate-100 dark:text-slate-100'
                      : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {t.label}
                  {t.id === 'inbox' && unread > 0 && (
                    <span
                      aria-label={`${unread} unread`}
                      className="min-w-4 rounded-full bg-red-600 px-1.5 py-px text-center text-[10px] leading-4 font-bold text-white"
                    >
                      {unread > 99 ? '99+' : unread}
                    </span>
                  )}
                </button>
              ))}
            </div>
            {tab === 'inbox' ? (
              <div className="min-h-0 flex-1 overflow-y-auto pb-1">
                {inbox.error ? (
                  <Failed message="Your Inbox didn’t load." onRetry={inbox.reload} />
                ) : (
                  <InboxList inbox={inbox} limit={20} bare />
                )}
              </div>
            ) : failed ? (
              <Failed
                message="Your items didn’t load."
                onRetry={tab === 'recent' ? home.reload : lists.reload}
              />
            ) : (
              <div
                className={`grid min-h-0 auto-rows-max content-start gap-2.5 overflow-y-auto pb-1 grid-cols-[repeat(auto-fill,minmax(150px,1fr))]`}
              >
                {loading && shown.length === 0
                  ? Array.from({ length: calls.length ? 6 : 8 }, (_, i) => (
                      <div
                        key={i}
                        className="h-[132px] animate-shimmer rounded-xl bg-slate-100 dark:bg-slate-800"
                      />
                    ))
                  : shown.map((item) => (
                      <ItemCard
                        key={item.id}
                        item={item}
                        appearance={appearance}
                        onOpen={open}
                        onContextMenu={menu.onContextMenu(item)}
                        previewClass="h-[84px]"
                        compact
                      />
                    ))}
                {!loading && shown.length === 0 && (
                  <p className="col-span-full py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    {EMPTY[tab]}
                  </p>
                )}
              </div>
            )}
          </section>

          {calls.length > 0 && (
            <aside
              className="flex w-[236px] flex-col gap-3 overflow-y-auto pb-1"
              aria-label="Live now"
            >
              <LiveNow calls={calls} appearance={appearance} />
            </aside>
          )}
        </div>
      )}

      <footer className="mt-3 flex items-center gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900">
        <Button
          icon={<CaptureIcon />}
          onClick={() =>
            void (async () => {
              await rpc.capture();
              window.close();
            })()
          }
        >
          Capture
        </Button>
        <Button icon={<PanelIcon />} onClick={openPanel}>
          Open Side Panel
        </Button>
        <span className="flex-1" />
        <NewMenu where={scopeName(team, teams) ?? 'My Space'} onPick={make} />
      </footer>
      {menu.element}
    </>
  );
}
