// The toolbar popup (extension.md "Toolbar popup"): search, Jump Back In / Starred / Shared With Me with live
// previews, Live Now, the Inbox, and New, Capture and Open Side Panel. The browser caps it at 800 by 600.
import { useEffect, useMemo, useRef, useState } from 'react';
import { TipButton } from '../ui/TipButton';
import type { ItemView } from '../shared/types';
import { readSettings, writeSettings } from '../shared/settings';
import { AppIcon, WorkspaceIcon, Wordmark } from '../ui/AppIcon';
import { Button, IconButton, Kbd } from '../ui/Button';
import { useDebounced, useLoad, useSession } from '../ui/hooks';
import { CaptureIcon, PanelIcon, SearchIcon, SettingsIcon } from '../ui/icons';
import { ItemCard, ItemRow } from '../ui/ItemCard';
import { rpc } from '../ui/rpc';
import { Failed, SignedOut } from '../ui/SignedOut';
import { useAppearance } from '../ui/theme';
import { APPS, appNoun } from '../shared/apps';
import { InboxList } from './InboxList';
import { LiveNow } from './LiveNow';
import { TeamSwitch } from './TeamSwitch';

type Tab = 'recent' | 'starred' | 'shared';
const TABS: { id: Tab; label: string }[] = [
  { id: 'recent', label: 'Jump Back In' },
  { id: 'starred', label: 'Starred' },
  { id: 'shared', label: 'Shared With Me' },
];

export function Popup() {
  const appearance = useAppearance();
  const { session } = useSession();
  const [team, setTeam] = useState<string | null>(null);
  useEffect(() => {
    void readSettings().then((s) => setTeam(s.team));
  }, []);

  if (!session) return <div className="h-[584px] w-[800px]" aria-busy="true" />;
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
    <div className="flex h-[584px] w-[800px] flex-col bg-white font-sans text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Body appearance={appearance} team={team} teams={session.teams} onTeam={chooseTeam} />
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
  team: string | null;
  teams: { id: string; name: string }[];
  onTeam: (team: string | null) => void;
}) {
  const [tab, setTab] = useState<Tab>('recent');
  const [query, setQuery] = useState('');
  const q = useDebounced(query, 140);
  const home = useLoad(() => rpc.home({ team }), [team]);
  const lists = useLoad<ItemView[]>(
    () => (tab === 'starred' ? rpc.pins() : tab === 'shared' ? rpc.shared() : Promise.resolve([])),
    [tab],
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
    const filter = (list: ItemView[] | undefined) =>
      (list ?? []).filter((i) => !team || i.teamId === team);
    if (tab === 'recent') return home.data?.recent ?? [];
    return filter(lists.data);
  }, [tab, home.data, lists.data, team]);

  const open = (item: ItemView) => {
    void rpc.open({ url: item.url });
    window.close();
  };

  const searching = query.trim().length > 0;
  const found = results.data ?? [];

  const onKey = (e: React.KeyboardEvent) => {
    if (!searching) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelected((s) => Math.min(s + 1, found.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelected((s) => Math.max(s - 1, 0));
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
        <WorkspaceIcon size={24} />
        <Wordmark className="text-base" />
        <TeamSwitch team={team} teams={teams} onTeam={onTeam} />
        <span className="flex-1" />
        {home.data && home.data.editing > 0 && (
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            <span className="size-2 rounded-full bg-emerald-500" aria-hidden="true" />
            {home.data.editing} live now
          </span>
        )}
        <IconButton label="Settings" onClick={() => void chrome.runtime.openOptionsPage()}>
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
            />
          ))}
          {!results.loading && found.length === 0 && (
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
                  className={`-mb-px border-b-2 pt-1 pb-2 text-[13px] font-semibold transition-colors ${
                    tab === t.id
                      ? 'border-slate-900 text-slate-900 dark:border-slate-100 dark:text-slate-100'
                      : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {(tab === 'recent' ? home.error : lists.error) ? (
              <Failed
                message="Your items didn’t load."
                onRetry={tab === 'recent' ? home.reload : lists.reload}
              />
            ) : (
              <div className="grid grid-cols-2 gap-3 overflow-y-auto pb-1">
                {(tab === 'recent' ? home.loading : lists.loading) && items.length === 0
                  ? Array.from({ length: 4 }, (_, i) => (
                      <div
                        key={i}
                        className="h-[158px] animate-shimmer rounded-xl bg-slate-100 dark:bg-slate-800"
                      />
                    ))
                  : items
                      .slice(0, 4)
                      .map((item) => (
                        <ItemCard
                          key={item.id}
                          item={item}
                          appearance={appearance}
                          onOpen={open}
                          previewClass="h-[110px]"
                        />
                      ))}
                {!(tab === 'recent' ? home.loading : lists.loading) && items.length === 0 && (
                  <p className="col-span-2 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    {tab === 'starred'
                      ? 'Star items in the Explorer and they show here.'
                      : tab === 'shared'
                        ? 'Nothing shared with you yet.'
                        : 'Nothing opened lately.'}
                  </p>
                )}
              </div>
            )}
          </section>

          <aside
            className="flex w-[252px] flex-col gap-3 overflow-y-auto pb-1"
            aria-label="Live now and Inbox"
          >
            <LiveNow calls={home.data?.live ?? []} appearance={appearance} />
            <InboxList />
          </aside>
        </div>
      )}

      <footer className="mt-3 flex items-center gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900">
        <span className="mr-0.5 text-xs font-semibold text-slate-600 dark:text-slate-300">New</span>
        {APPS.map((app) => (
          <TipButton
            key={app}
            label={`New ${appNoun(app).toLowerCase()} in ${app}`}
            onClick={() => {
              void rpc.newItem({ app, team });
              window.close();
            }}
            className="size-9 border border-slate-200 bg-white transition-transform hover:-translate-y-px dark:border-slate-700 dark:bg-slate-950"
          >
            <AppIcon app={app} size={22} />
          </TipButton>
        ))}
        <span className="flex-1" />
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
        <Button
          tone="primary"
          icon={<PanelIcon />}
          onClick={() =>
            void (async () => {
              await rpc.openInPanel({});
              window.close();
            })()
          }
        >
          Open Side Panel
        </Button>
      </footer>
    </>
  );
}
