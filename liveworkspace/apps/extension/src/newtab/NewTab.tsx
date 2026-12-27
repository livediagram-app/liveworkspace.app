// The new tab (extension.md "New tab"). Off: a plain page with one box that searches with the browser's default
// engine. On: the Explorer's Home on the new tab. A hero over the backdrop the person picked (the greeting, one box
// that searches the workspace, asks AI with Tab or takes a web address, and What you can make), Continue and Pinned in
// a fixed top row, then Recent, Live Now, Due Today and the Inbox in the columns the person arranged in Customise.
// The shell paints at once; each block fills in as its read answers.
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '../background/auth';
import { onSettings, readSettings, writeSettings } from '../shared/settings';
import { explorerUrl } from '../shared/env';
import { scopeName, type Scope } from '../shared/scope';
import { WorkspaceIcon, Wordmark } from '../ui/AppIcon';
import { Button, IconButton } from '../ui/Button';
import { useAccountKey, useLoad, useSession } from '../ui/hooks';
import { BellIcon, CheckIcon, CustomiseIcon, SearchIcon, SettingsIcon } from '../ui/icons';
import { useItemMenu } from '../ui/ItemMenu';
import { rpc } from '../ui/rpc';
import { SignedOut } from '../ui/SignedOut';
import { useAppearance } from '../ui/theme';
import { InboxList, useInbox } from '../popup/InboxList';
import { TeamSwitch } from '../popup/TeamSwitch';
import { Hero } from './Hero';
import { columns, DEFAULT_LAYOUT, type NewTabLayout, type WidgetId } from './layout';
import {
  ContinuePanel,
  HeadLink,
  LivePanel,
  PANEL,
  PanelHead,
  PinnedPanel,
  RecentPanel,
} from './Panels';
import { sections } from './sections';
import { DueToday } from './Today';
import { dayLine, greetName, greeting, hintedOn, rememberOn } from './words';

// Customise is opened now and then: it loads at the press, not with the page.
const Customise = lazy(() => import('./Customise').then((m) => ({ default: m.Customise })));

export function NewTab() {
  const [on, setOn] = useState(hintedOn);
  useAppearance();
  useEffect(() => {
    const take = (next: boolean) => {
      setOn(next);
      rememberOn(next);
    };
    void readSettings().then((s) => take(s.newTab));
    return onSettings((s) => take(s.newTab));
  }, []);
  return on ? <Dashboard /> : <PlainSearch />;
}

/** Off: one box, the browser's own search engine, nothing else. */
export function PlainSearch() {
  const [text, setText] = useState('');
  return (
    <main className="flex min-h-screen items-start justify-center bg-white px-6 pt-[28vh] font-sans dark:bg-slate-950">
      <form
        role="search"
        className="w-full max-w-[584px]"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim())
            void chrome.search.query({ text: text.trim(), disposition: 'CURRENT_TAB' });
        }}
      >
        <label className="flex h-12 items-center gap-3 rounded-full border border-slate-300 bg-white px-5 text-slate-500 shadow-[0_1px_6px_rgba(15,23,42,0.08)] focus-within:border-slate-400 focus-within:shadow-[0_2px_10px_rgba(15,23,42,0.14)] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
          <SearchIcon />
          <input
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label="Search the web"
            placeholder="Search the web"
            className="min-w-0 flex-1 bg-transparent text-base text-slate-900 outline-none placeholder:text-slate-500 dark:text-slate-100 dark:placeholder:text-slate-400"
          />
        </label>
      </form>
    </main>
  );
}

const EXPLORER = explorerUrl();

/** The layout as last saved, and a setter that shows a change at once and saves it. */
function useLayout(): [NewTabLayout, (next: NewTabLayout) => void] {
  const [layout, setLayout] = useState<NewTabLayout>(DEFAULT_LAYOUT);
  useEffect(() => {
    void readSettings().then((s) => setLayout(s.newTabLayout));
    return onSettings((s) => setLayout(s.newTabLayout));
  }, []);
  const change = useCallback((next: NewTabLayout) => {
    setLayout(next);
    void writeSettings({ newTabLayout: next });
  }, []);
  return [layout, change];
}

function Dashboard() {
  const { session } = useSession();
  const [team, setTeam] = useState<Scope>(null);
  const [layout, setLayout] = useLayout();
  const [customising, setCustomising] = useState(false);
  const customiseButton = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    void readSettings().then((s) => setTeam(s.team));
  }, []);
  const signedIn = session?.signedIn ? session : null;
  const accountKey = useAccountKey(signedIn?.sub);
  const teamName = scopeName(team, signedIn?.teams ?? []);
  const name = greetName(signedIn?.name, signedIn?.email);
  // The moment the tab opened: the greeting and the day hold still while it stays open.
  const [now] = useState(Date.now);
  const closeCustomise = useCallback(() => {
    setCustomising(false);
    customiseButton.current?.querySelector('button')?.focus();
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <nav
        aria-label="liveworkspace"
        // Over the hero's layer, so the space menu opens on top of it.
        className="relative z-20 mx-auto flex max-w-[1440px] items-center gap-3 px-5 pt-4 sm:px-8"
      >
        <a
          href={EXPLORER}
          aria-label="Open the liveworkspace Explorer"
          className="flex items-center gap-2.5 rounded-lg py-1 pr-2 hover:opacity-80"
        >
          <WorkspaceIcon size={28} />
          <Wordmark className="text-lg" />
        </a>
        {signedIn && (
          <TeamSwitch
            team={team}
            teams={signedIn.teams}
            onTeam={(next) => {
              setTeam(next);
              void writeSettings({ team: next });
            }}
          />
        )}
        <span className="flex-1" />
        <span ref={customiseButton}>
          <Button
            tone="quiet"
            size="md"
            icon={<CustomiseIcon />}
            aria-expanded={customising}
            onClick={() => (customising ? closeCustomise() : setCustomising(true))}
          >
            Customise
          </Button>
        </span>
        <IconButton
          label="Settings"
          side="bottom-end"
          // In this tab: the new tab is a blank start, and a second tab for Settings was easy to miss.
          onClick={() => location.assign(chrome.runtime.getURL('options/index.html'))}
        >
          <SettingsIcon />
        </IconButton>
      </nav>
      <main
        className={`mx-auto max-w-[1440px] px-5 pt-4 pb-16 transition-[padding] sm:px-8 ${customising ? 'min-[90rem]:pr-[392px]' : ''}`}
      >
        <Hero
          layout={layout}
          team={team}
          day={`${dayLine(now)}${teamName ? ` · ${teamName}` : ''}`}
          greeting={`${greeting(new Date(now).getHours())}${name ? `, ${name}` : ''}`}
        />

        {session && !signedIn ? (
          <div className={`mt-6 ${PANEL}`}>
            <SignedOut />
          </div>
        ) : (
          <Day key={accountKey} session={signedIn} team={team} layout={layout} />
        )}
      </main>
      {customising && (
        <Suspense fallback={null}>
          <Customise
            layout={layout}
            onChange={setLayout}
            onTurnOff={() => void writeSettings({ newTab: false })}
            onClose={closeCustomise}
          />
        </Suspense>
      )}
    </div>
  );
}

function Day({
  session,
  team,
  layout,
}: {
  session: Extract<Session, { signedIn: true }> | null;
  team: string | null;
  layout: NewTabLayout;
}) {
  const appearance = useAppearance();
  // Asked once the session is known, so a signed-out start never fires reads that only fail.
  const home = useLoad(
    () => (session ? rpc.home({ team }) : new Promise<never>(() => undefined)),
    [session?.sub, team],
    `home:${team ?? ''}`,
  );
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const parts = useMemo(() => {
    const keep = <T extends { id: string }>(list: T[] | undefined) =>
      (list ?? []).filter((i) => !gone.has(i.id));
    return sections({
      recent: keep(home.data?.recent),
      pins: keep(home.data?.pins),
      live: home.data?.live ?? [],
    });
  }, [home.data, gone]);
  const open = (i: { url: string }) => location.assign(i.url);
  const menu = useItemMenu({
    onOpen: open,
    pinned: new Set(parts.pins.map((p) => p.id)),
    onPinned: () => home.reload(),
    onTrashed: (i) => setGone((g) => new Set(g).add(i.id)),
    onRestored: (i) => setGone((g) => new Set([...g].filter((id) => id !== i.id))),
  });
  const inbox = useInbox();
  const loading = !home.data && !home.error;

  const widget = (id: WidgetId, wide: boolean) => {
    if (id === 'recent') {
      if (loading) return <div key={id} className={`${PANEL} h-[320px] animate-shimmer`} />;
      if (home.error)
        return (
          <p
            key={id}
            className={`${PANEL} flex items-center justify-between gap-3 text-sm text-slate-600 dark:text-slate-300`}
          >
            Your recent items didn’t load.
            <Button size="sm" onClick={home.reload}>
              Try Again
            </Button>
          </p>
        );
      if (!parts.recent.length) return null;
      return (
        <RecentPanel
          key={id}
          items={parts.recent}
          wide={wide}
          appearance={appearance}
          onOpen={open}
          onMenu={menu.onContextMenu}
        />
      );
    }
    if (id === 'live')
      return parts.live.length ? (
        <LivePanel key={id} rows={parts.live} wide={wide} onOpen={open} />
      ) : null;
    if (id === 'due')
      return session ? <DueToday key={id} viewer={session.sub} className={PANEL} /> : null;
    // The Inbox steps aside when it is clear.
    if (inbox.data && !inbox.data.rows.length) return null;
    const unread = inbox.data?.count ?? 0;
    return (
      <section key={id} aria-labelledby="newtab-inbox" className={PANEL}>
        <PanelHead
          id="newtab-inbox"
          title="Inbox"
          icon={<BellIcon />}
          tone="rose"
          extra={unread ? `${unread} new` : null}
          action={
            <span className="flex items-center gap-0.5">
              {unread > 0 && (
                <IconButton
                  label="Mark All Read"
                  side="bottom"
                  onClick={() => void rpc.markAllRead().then(inbox.reload)}
                >
                  <CheckIcon size={16} />
                </IconButton>
              )}
              <HeadLink href={`${EXPLORER}/inbox`}>Open</HeadLink>
            </span>
          }
        />
        {session && inbox.error && !inbox.data ? (
          <p className="flex items-center justify-between gap-3 text-sm text-slate-600 dark:text-slate-300">
            Your Inbox didn’t load.
            <Button size="sm" onClick={inbox.reload}>
              Try Again
            </Button>
          </p>
        ) : session ? (
          <InboxList
            inbox={inbox}
            limit={wide ? 8 : 5}
            bare
            hostMarksRead
            // In place, as every other new tab item opens: closing the page would close the tab.
            openRow={(url) => location.assign(url)}
          />
        ) : (
          <div className="h-32 animate-shimmer rounded-lg bg-slate-100 dark:bg-slate-800" />
        )}
      </section>
    );
  };
  const cols = columns(layout);
  // Drawn first, so a column whose widgets all step aside gives the other its width.
  const main = cols.main.map((id) => widget(id, true)).filter(Boolean);
  const side = cols.side.map((id) => widget(id, !main.length)).filter(Boolean);

  return (
    <div className="mt-6 flex flex-col gap-5">
      <div
        className={`grid gap-5 ${parts.continued || loading ? 'min-[60rem]:grid-cols-[minmax(0,1fr)_minmax(0,25rem)]' : ''}`}
      >
        {loading ? (
          <div className={`${PANEL} min-h-[260px] animate-shimmer`} />
        ) : (
          parts.continued && (
            <ContinuePanel
              item={parts.continued}
              runners={parts.runners}
              appearance={appearance}
              onOpen={open}
              onMenu={menu.onContextMenu}
            />
          )
        )}
        <PinnedPanel
          pins={parts.pins}
          loading={loading}
          appearance={appearance}
          onOpen={open}
          onMenu={menu.onContextMenu}
          onUnpinned={home.reload}
        />
      </div>
      {/* Two columns from 60rem; an empty column (nothing placed, or nothing to show) gives the other its width. */}
      <div className="flex flex-col gap-5 min-[60rem]:flex-row min-[60rem]:items-start">
        {main.length > 0 && <div className="flex min-w-0 flex-1 flex-col gap-5">{main}</div>}
        {side.length > 0 && (
          <div
            className={`flex min-w-0 flex-col gap-5 ${main.length ? 'min-[60rem]:w-[25rem] min-[60rem]:shrink-0' : 'flex-1'}`}
          >
            {side}
          </div>
        )}
      </div>
      {menu.element}
    </div>
  );
}
