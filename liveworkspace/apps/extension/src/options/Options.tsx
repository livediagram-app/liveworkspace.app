// The extension's settings (extension.md "Settings"): the account, Live links (and the every-site permission it asks
// for), the new tab, call and Inbox notifications, the look, keyboard shortcuts, and what the extension reads.
import { useEffect, useState, type ReactNode } from 'react';
import { explorerUrl } from '../shared/env';
import { onSettings, readSettings, writeSettings, type Settings } from '../shared/settings';
import { WorkspaceIcon, Wordmark } from '../ui/AppIcon';
import { Button, Kbd } from '../ui/Button';
import { useSession } from '../ui/hooks';
import { rpc } from '../ui/rpc';
import { useAppearance } from '../ui/theme';
import { Switch } from './Switch';

/** Every site: the one optional host permission, for Live links alone (manifest optional_host_permissions). */
export const ALL_SITES = '<all_urls>';
export const SHORTCUTS_PAGE = 'chrome://extensions/shortcuts';

/** The manifest's shortcuts as the browser holds them now (the person may have changed them). */
type Shortcut = { name: string; description: string; keys: string };
const COMMAND_WORDS: Record<string, string> = { _execute_action: 'Open liveworkspace' };

export function useAllSites(): [boolean | null, (granted: boolean) => void] {
  const [granted, setGranted] = useState<boolean | null>(null);
  useEffect(() => {
    const check = () =>
      void chrome.permissions
        .contains({ origins: [ALL_SITES] })
        .then(setGranted, () => setGranted(false));
    check();
    chrome.permissions.onAdded.addListener(check);
    chrome.permissions.onRemoved.addListener(check);
    return () => {
      chrome.permissions.onAdded.removeListener(check);
      chrome.permissions.onRemoved.removeListener(check);
    };
  }, []);
  return [granted, setGranted];
}

export function Options() {
  useAppearance();
  const { session, recheck } = useSession();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [granted, setGranted] = useAllSites();
  const [refused, setRefused] = useState(false);
  const [shortcuts, setShortcuts] = useState<Shortcut[]>([]);

  useEffect(() => {
    void readSettings().then(setSettings);
    void chrome.commands?.getAll?.().then((list) =>
      setShortcuts(
        list.map((c) => ({
          name: c.name ?? '',
          description: c.description || COMMAND_WORDS[c.name ?? ''] || c.name || '',
          keys: c.shortcut ?? '',
        })),
      ),
    );
    return onSettings(setSettings);
  }, []);

  const save = (change: Partial<Settings>) => {
    setSettings((s) => (s ? { ...s, ...change } : s));
    return writeSettings(change);
  };

  const setLiveLinks = (on: boolean) => {
    setRefused(false);
    if (on) {
      // Asked in the click itself: the browser shows its prompt only for a person's gesture.
      void chrome.permissions.request({ origins: [ALL_SITES] }).then(async (ok) => {
        setGranted(ok);
        if (ok) await save({ liveLinks: true });
        else setRefused(true);
      });
    } else {
      void save({ liveLinks: false }).then(() =>
        chrome.permissions.remove({ origins: [ALL_SITES] }).then(() => setGranted(false)),
      );
    }
  };

  const liveLinksOn = Boolean(settings?.liveLinks && granted);

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <main className="mx-auto max-w-[680px] px-6 pt-10 pb-16">
        <header className="mb-7 flex items-center gap-3">
          <a
            href={explorerUrl()}
            aria-label="Open the liveworkspace Explorer"
            className="rounded-lg hover:opacity-80"
          >
            <WorkspaceIcon size={32} />
          </a>
          <div>
            <Wordmark className="text-xl" />
            <h1 className="text-sm text-slate-600 dark:text-slate-400">Extension settings</h1>
          </div>
        </header>

        <Section title="Account">
          <Row
            label={session?.signedIn ? 'Signed in' : 'Not signed in'}
            detail={
              session === null
                ? 'Checking…'
                : session.signedIn
                  ? `As ${session.email ?? 'your liveworkspace account'}, the account signed in to liveworkspace.app in this browser.`
                  : 'Sign in to liveworkspace.app in this browser and the extension signs in with it.'
            }
          >
            {session?.signedIn ? (
              <Button onClick={() => void rpc.signOut().finally(recheck)}>Sign Out</Button>
            ) : (
              <Button tone="primary" disabled={session === null} onClick={() => void rpc.signIn()}>
                Sign In
              </Button>
            )}
          </Row>
        </Section>

        <Section title="On other sites">
          <Row
            label="Live links"
            id="live-links"
            detail={
              <>
                Links to your items on any site show their app’s icon, a live dot when someone is in
                them, and a preview when you pause on them. Pasting one offers its title as the
                link. Turning this on asks the browser to let the extension read every site; turning
                it off gives that back.
                {refused && (
                  <span className="mt-1 block font-medium text-red-700 dark:text-red-400">
                    The browser didn’t allow it, so Live links stays off.
                  </span>
                )}
              </>
            }
          >
            <Switch
              label="Live links"
              on={liveLinksOn}
              disabled={!settings || granted === null}
              onChange={setLiveLinks}
            />
          </Row>
        </Section>

        <Section title="New tab">
          <Row
            label="Your day on the new tab"
            detail="A greeting, one box to search your workspace or ask AI, Jump Back In, calls on now, cards due today and your Inbox. Off, the new tab is a plain search box."
          >
            <Switch
              label="Your day on the new tab"
              on={Boolean(settings?.newTab)}
              disabled={!settings}
              onChange={(on) => void save({ newTab: on })}
            />
          </Row>
        </Section>

        <Section title="Notifications">
          <Row label="Calls" detail="When a call starts in an item or space you’re in, with Join.">
            <Switch
              label="Call notifications"
              on={Boolean(settings?.callNotifications)}
              disabled={!settings}
              onChange={(on) => void save({ callNotifications: on })}
            />
          </Row>
          <Row label="Inbox" detail="New comments, mentions and cards assigned to you.">
            <Switch
              label="Inbox notifications"
              on={Boolean(settings?.inboxNotifications)}
              disabled={!settings}
              onChange={(on) => void save({ inboxNotifications: on })}
            />
          </Row>
        </Section>

        <Section title="Appearance">
          <Row label="Look" detail="Follow the browser, or keep it light or dark.">
            <Segmented
              value={settings?.appearance ?? 'system'}
              onChange={(appearance) => void save({ appearance })}
            />
          </Row>
        </Section>

        <Section title="Keyboard shortcuts">
          <ul className="divide-y divide-slate-100 px-4 dark:divide-slate-800">
            {shortcuts.map((s) => (
              <li key={s.name} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                <span>{s.description}</span>
                {s.keys ? (
                  <Kbd>{s.keys}</Kbd>
                ) : (
                  <span className="text-xs text-slate-500 dark:text-slate-400">Not set</span>
                )}
              </li>
            ))}
          </ul>
          <div className="flex justify-end border-t border-slate-100 px-4 py-3 dark:border-slate-800">
            <Button size="sm" onClick={() => void chrome.tabs.create({ url: SHORTCUTS_PAGE })}>
              Change Shortcuts
            </Button>
          </div>
        </Section>

        <section
          aria-labelledby="privacy"
          className="mt-8 text-[13px] leading-relaxed text-slate-600 dark:text-slate-400"
        >
          <h2
            id="privacy"
            className="mb-1.5 text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400"
          >
            What the extension reads
          </h2>
          <p>
            It talks only to liveworkspace and its apps, as you. It reads the tab you’re on only
            when you act on it: the command bar, a capture, a clip or the side panel. With Live
            links on, it looks for links to your items on the pages you open, and asks liveworkspace
            about those items alone. A page’s text goes to liveworkspace only when you ask (Ask AI,
            or a summary on a capture). It keeps no history of the pages you visit.
          </p>
        </section>
      </main>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = `section-${title.toLowerCase().replace(/\W+/g, '-')}`;
  return (
    <section aria-labelledby={id} className="mb-5">
      <h2
        id={id}
        className="mb-2 px-1 text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400"
      >
        {title}
      </h2>
      <div className="overflow-hidden rounded-xl bg-white shadow-[0_0_0_1px_#e2e8f0] dark:bg-slate-900 dark:shadow-[0_0_0_1px_#1e293b]">
        {children}
      </div>
    </section>
  );
}

function Row({
  label,
  detail,
  id,
  children,
}: {
  label: string;
  detail: ReactNode;
  id?: string;
  children: ReactNode;
}) {
  return (
    <div
      id={id}
      className="flex items-center gap-4 border-b border-slate-100 px-4 py-3.5 last:border-0 dark:border-slate-800"
    >
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold">{label}</div>
        <div className="mt-0.5 text-[13px] leading-snug text-slate-600 dark:text-slate-400">
          {detail}
        </div>
      </div>
      {children}
    </div>
  );
}

const LOOKS: { id: Settings['appearance']; label: string }[] = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

function Segmented({
  value,
  onChange,
}: {
  value: Settings['appearance'];
  onChange: (v: Settings['appearance']) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Look"
      className="inline-flex shrink-0 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800"
    >
      {LOOKS.map((look) => (
        <button
          key={look.id}
          type="button"
          role="radio"
          aria-checked={value === look.id}
          onClick={() => onChange(look.id)}
          className={`h-7 rounded-md px-3 text-xs font-semibold transition-colors ${value === look.id ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100' : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'}`}
        >
          {look.label}
        </button>
      ))}
    </div>
  );
}
