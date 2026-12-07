// The new tab (extension.md "New tab"). Off: a plain page with one box that searches with the browser's default
// engine. On: the person's day across every app, a greeting, one box that searches the workspace, asks AI (Tab) or
// takes a web address, Jump Back In with live previews, calls on now with Join, cards due today, and the Inbox. The
// shell paints at once; each block fills in as its read answers.
import { useEffect, useState } from 'react';
import type { Session } from '../background/auth';
import { onSettings, readSettings, writeSettings } from '../shared/settings';
import { explorerUrl } from '../shared/env';
import { scopeName, type Scope } from '../shared/scope';
import { WorkspaceIcon, Wordmark } from '../ui/AppIcon';
import { Button, IconButton } from '../ui/Button';
import { useLoad, useSession } from '../ui/hooks';
import { EyeOffIcon, SearchIcon, SettingsIcon } from '../ui/icons';
import { ItemCard } from '../ui/ItemCard';
import { useItemMenu } from '../ui/ItemMenu';
import { rpc } from '../ui/rpc';
import { SignedOut } from '../ui/SignedOut';
import { useAppearance } from '../ui/theme';
import { InboxList, useInbox } from '../popup/InboxList';
import { TeamSwitch } from '../popup/TeamSwitch';
import { AskBox } from './AskBox';
import { DueToday, LiveCalls } from './Today';
import { dayLine, greetName, greeting, hintedOn, rememberOn } from './words';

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

function Dashboard() {
  const { session } = useSession();
  const [team, setTeam] = useState<Scope>(null);
  useEffect(() => {
    void readSettings().then((s) => setTeam(s.team));
  }, []);
  const signedIn = session?.signedIn ? session : null;
  const teamName = scopeName(team, signedIn?.teams ?? []);
  const name = greetName(signedIn?.name, signedIn?.email);
  // The moment the tab opened: the greeting and the day hold still while it stays open.
  const [now] = useState(Date.now);

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <nav
        aria-label="liveworkspace"
        className="mx-auto flex max-w-[1180px] items-center gap-3 px-6 pt-5 sm:px-8"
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
        <IconButton
          label="Turn Off New Tab Page"
          side="bottom-end"
          onClick={() => void writeSettings({ newTab: false })}
        >
          <EyeOffIcon />
        </IconButton>
        <IconButton
          label="Settings"
          side="bottom-end"
          onClick={() => void chrome.runtime.openOptionsPage()}
        >
          <SettingsIcon />
        </IconButton>
      </nav>
      <div className="mx-auto max-w-[1180px] px-6 pt-9 pb-16 sm:px-8">
        <header>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {dayLine(now)}
            {teamName && ` · ${teamName}`}
          </p>
          <h1 className="mt-1 text-[40px] leading-tight font-extrabold tracking-[-1px]">
            {greeting(new Date(now).getHours())}
            {name && `, ${name}`}
          </h1>
        </header>

        <div className="mt-5">
          <AskBox team={team} />
        </div>

        {session && !signedIn ? (
          <div className="mt-10 rounded-2xl bg-white shadow-[0_0_0_1px_#e2e8f0] dark:bg-slate-900 dark:shadow-[0_0_0_1px_#334155]">
            <SignedOut />
          </div>
        ) : (
          <Day session={signedIn} team={team} />
        )}
      </div>
    </div>
  );
}

const PANEL =
  'rounded-xl bg-white p-4 shadow-[0_0_0_1px_#e2e8f0] dark:bg-slate-900 dark:shadow-[0_0_0_1px_#1e293b]';

function Day({
  session,
  team,
}: {
  session: Extract<Session, { signedIn: true }> | null;
  team: string | null;
}) {
  const appearance = useAppearance();
  // Asked once the session is known, so a signed-out start never fires reads that only fail.
  const home = useLoad(
    () => (session ? rpc.home({ team }) : new Promise<never>(() => undefined)),
    [session?.sub, team],
    `home:${team ?? ''}`,
  );
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const recent = (home.data?.recent ?? []).filter((i) => !gone.has(i.id)).slice(0, 8);
  const menu = useItemMenu({
    onOpen: (i) => location.assign(i.url),
    pinned: new Set((home.data?.pins ?? []).map((p) => p.id)),
    onPinned: () => home.reload(),
    onTrashed: (i) => setGone((g) => new Set(g).add(i.id)),
    onRestored: (i) => setGone((g) => new Set([...g].filter((id) => id !== i.id))),
  });
  const inbox = useInbox();
  const inboxEmpty = Boolean(inbox.data && !inbox.data.rows.length);

  return (
    <div className="mt-8 flex flex-col gap-7 lg:flex-row">
      <section aria-labelledby="jump-back-in" className="min-w-0 flex-1">
        <h2 id="jump-back-in" className="mb-3 text-[15px] font-bold">
          Jump Back In
        </h2>
        <div className="grid auto-rows-max grid-cols-[repeat(auto-fill,minmax(232px,1fr))] gap-4">
          {!home.data &&
            !home.error &&
            Array.from({ length: 6 }, (_, i) => (
              <div
                key={i}
                className="h-[198px] animate-shimmer rounded-xl bg-white shadow-[0_0_0_1px_#e2e8f0] dark:bg-slate-900 dark:shadow-[0_0_0_1px_#1e293b]"
              />
            ))}
          {recent.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              appearance={appearance}
              previewClass="h-[150px]"
              onOpen={(i) => location.assign(i.url)}
              onContextMenu={menu.onContextMenu(item)}
            />
          ))}
        </div>
        {home.data && !recent.length && (
          <p className={`${PANEL} text-center text-sm text-slate-600 dark:text-slate-300`}>
            What you open in any app shows here.
          </p>
        )}
        {home.error && (
          <p
            className={`${PANEL} flex items-center justify-between gap-3 text-sm text-slate-600 dark:text-slate-300`}
          >
            Your recent items didn’t load.
            <Button size="sm" onClick={home.reload}>
              Try Again
            </Button>
          </p>
        )}
      </section>

      {/* Empty (no calls, nothing due, Inbox clear): it steps aside and Jump Back In takes the width. */}
      <aside className="flex w-full flex-col gap-4 empty:hidden lg:w-[340px] lg:shrink-0">
        {home.data && home.data.live.length > 0 && (
          <LiveCalls calls={home.data.live} className={PANEL} />
        )}
        {session && <DueToday viewer={session.sub} className={PANEL} />}
        {!inboxEmpty && (
          <div className={PANEL}>
            {session ? (
              <InboxList inbox={inbox} limit={6} />
            ) : (
              <div className="h-32 animate-shimmer rounded-lg bg-slate-100 dark:bg-slate-800" />
            )}
          </div>
        )}
      </aside>
      {menu.element}
    </div>
  );
}
