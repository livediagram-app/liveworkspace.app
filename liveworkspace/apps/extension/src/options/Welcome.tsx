// The first run (extension.md "First run"): opened once when the extension is installed, it sets the look, the new
// tab and Live links in a few clicks, shows how to reach the extension, and signs in. Every choice saves as it is
// made and lives on in Settings.
import { useEffect, useState, type ReactNode } from 'react';
import { onSettings, readSettings, writeSettings, type Settings } from '../shared/settings';
import { APPS } from '../shared/apps';
import { AppIcon, WorkspaceIcon, Wordmark } from '../ui/AppIcon';
import { Button, Kbd } from '../ui/Button';
import { CheckIcon } from '../ui/icons';
import { useSession } from '../ui/hooks';
import { rpc } from '../ui/rpc';
import { useAppearance } from '../ui/theme';
import { ALL_SITES, useAllSites } from './Options';
import { Switch } from './Switch';

export const WELCOME_HASH = '#welcome';

export function Welcome() {
  useAppearance();
  const { session } = useSession();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [granted, setGranted] = useAllSites();
  const [refused, setRefused] = useState(false);

  useEffect(() => {
    void readSettings().then(setSettings);
    return onSettings(setSettings);
  }, []);

  const save = (change: Partial<Settings>) => {
    setSettings((s) => (s ? { ...s, ...change } : s));
    void writeSettings(change);
  };

  const setLiveLinks = (on: boolean) => {
    setRefused(false);
    if (!on) {
      save({ liveLinks: false });
      void chrome.permissions.remove({ origins: [ALL_SITES] }).then(() => setGranted(false));
      return;
    }
    // Asked in the click itself: the browser shows its prompt only for a person's gesture.
    void chrome.permissions.request({ origins: [ALL_SITES] }).then((ok) => {
      setGranted(ok);
      if (ok) save({ liveLinks: true });
      else setRefused(true);
    });
  };

  const done = () =>
    void chrome.tabs.getCurrent().then((tab) => {
      if (tab?.id !== undefined) void chrome.tabs.remove(tab.id);
      else window.close();
    });

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <main className="mx-auto max-w-[760px] px-6 pt-14 pb-20">
        <header className="flex flex-col items-center text-center">
          <WorkspaceIcon size={48} />
          <h1 className="mt-5 text-[34px] leading-tight font-extrabold tracking-[-0.8px]">
            Welcome to <Wordmark className="font-extrabold" />
          </h1>
          <p className="mt-2 max-w-[520px] text-[15px] text-slate-600 dark:text-slate-400">
            Your diagrams, plans, docs, designs, spaces, pages and sites, one shortcut from any tab.
            Set it up your way: every choice saves as you make it, and lives on in Settings.
          </p>
          <div className="mt-5 flex items-center gap-2" aria-hidden="true">
            {APPS.map((app) => (
              <span
                key={app}
                className="flex size-9 items-center justify-center rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <AppIcon app={app} size={22} />
              </span>
            ))}
          </div>
        </header>

        <Step n={1} title="Your account">
          {session === null ? (
            <div className="h-14 animate-shimmer rounded-xl bg-slate-100 dark:bg-slate-800" />
          ) : session.signedIn ? (
            <p className="flex items-center gap-2.5 text-sm">
              <span className="flex size-6 items-center justify-center rounded-full bg-emerald-600 text-white">
                <CheckIcon size={13} />
              </span>
              <span>
                Signed in as <b className="font-semibold">{session.email ?? 'your account'}</b>, the
                account signed in to liveworkspace.app in this browser.
              </span>
            </p>
          ) : (
            <div className="flex items-center gap-4">
              <p className="flex-1 text-sm text-slate-600 dark:text-slate-400">
                The extension uses the account you’re signed in to liveworkspace.app with in this
                browser. Sign in there and it follows.
              </p>
              <Button tone="primary" onClick={() => void rpc.signIn()}>
                Sign In
              </Button>
            </div>
          )}
        </Step>

        <Step n={2} title="Pick a look">
          <div role="radiogroup" aria-label="Look" className="grid grid-cols-3 gap-3">
            {LOOKS.map((look) => (
              <Choice
                key={look.id}
                label={look.label}
                selected={settings?.appearance === look.id}
                onPick={() => save({ appearance: look.id })}
              >
                <LookSketch look={look.id} />
              </Choice>
            ))}
          </div>
        </Step>

        <Step n={3} title="Your new tab">
          <div role="radiogroup" aria-label="New tab" className="grid grid-cols-2 gap-3">
            <Choice
              label="Your Day"
              detail="Search, Ask AI, Jump Back In, calls, cards due and your Inbox."
              selected={settings?.newTab === true}
              onPick={() => save({ newTab: true })}
            >
              <DaySketch />
            </Choice>
            <Choice
              label="Browser’s Own"
              detail="The new tab stays as it is. Turn Your Day on in Settings any time."
              selected={settings?.newTab === false}
              onPick={() => save({ newTab: false })}
            >
              <PlainSketch />
            </Choice>
          </div>
        </Step>

        <Step n={4} title="Live links on other sites">
          <div className="flex items-start gap-4">
            <p className="flex-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Links to your items on any site get their app’s icon, a live dot when someone is in
              them, and a preview when you pause on them. Pasting one offers its title. The browser
              asks first, as it reads the pages you open.
              {refused && (
                <span className="mt-1 block font-medium text-red-700 dark:text-red-400">
                  The browser didn’t allow it, so Live links stays off.
                </span>
              )}
            </p>
            <Switch
              label="Live links"
              on={Boolean(settings?.liveLinks && granted)}
              disabled={!settings || granted === null}
              onChange={setLiveLinks}
            />
          </div>
        </Step>

        <Step n={5} title="Keep it close">
          <ul className="grid grid-cols-3 gap-3 text-sm">
            <Tip keys="Alt L" text="Search and act on any page" />
            <Tip keys="Alt Shift L" text="Open liveworkspace" />
            <Tip keys="Alt Shift S" text="Capture part of a page" />
          </ul>
          <p className="mt-3 text-[13px] text-slate-600 dark:text-slate-400">
            Pin it beside the address bar: open the puzzle piece in the toolbar and choose the pin
            next to liveworkspace.
          </p>
        </Step>

        <div className="mt-8 flex justify-center">
          <Button tone="primary" size="lg" className="min-w-[200px]" onClick={done}>
            Done
          </Button>
        </div>
      </main>
    </div>
  );
}

const LOOKS: { id: Settings['appearance']; label: string }[] = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section
      aria-label={title}
      className="mt-6 rounded-2xl bg-white p-5 shadow-[0_0_0_1px_#e2e8f0] dark:bg-slate-900 dark:shadow-[0_0_0_1px_#1e293b]"
    >
      <h2 className="mb-3.5 flex items-center gap-2.5 text-[15px] font-bold">
        <span className="flex size-6 items-center justify-center rounded-full bg-slate-900 text-xs text-white dark:bg-slate-100 dark:text-slate-900">
          {n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Choice({
  label,
  detail,
  selected,
  onPick,
  children,
}: {
  label: string;
  detail?: string;
  selected: boolean;
  onPick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onPick}
      className={`group relative rounded-xl border-2 p-2 text-left transition-colors ${
        selected
          ? 'border-slate-900 dark:border-slate-100'
          : 'border-slate-200 hover:border-slate-400 dark:border-slate-700 dark:hover:border-slate-500'
      }`}
    >
      {children}
      <span className="mt-2 flex items-center gap-2 px-1 text-sm font-semibold">
        {label}
        {selected && (
          <span className="flex size-4 items-center justify-center rounded-full bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
            <CheckIcon size={10} />
          </span>
        )}
      </span>
      {detail && (
        <span className="mt-0.5 block px-1 pb-0.5 text-xs leading-snug text-slate-600 dark:text-slate-400">
          {detail}
        </span>
      )}
    </button>
  );
}

/** A small page in the look: light, dark, or split for System. */
function LookSketch({ look }: { look: Settings['appearance'] }) {
  const page = (dark: boolean) => (
    <div className={`flex h-full flex-col gap-1.5 p-2.5 ${dark ? 'bg-slate-900' : 'bg-white'}`}>
      <div className={`h-2 w-1/2 rounded-full ${dark ? 'bg-slate-600' : 'bg-slate-300'}`} />
      <div className={`h-4 rounded-md ${dark ? 'bg-slate-800' : 'bg-slate-100'}`} />
      <div className="grid flex-1 grid-cols-2 gap-1.5">
        <div className={`rounded-md ${dark ? 'bg-slate-800' : 'bg-slate-100'}`} />
        <div className={`rounded-md ${dark ? 'bg-slate-800' : 'bg-slate-100'}`} />
      </div>
    </div>
  );
  return (
    <div
      aria-hidden="true"
      className="flex h-[92px] overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700"
    >
      {look === 'system' ? (
        <>
          <div className="w-1/2 overflow-hidden">{page(false)}</div>
          <div className="w-1/2 overflow-hidden">{page(true)}</div>
        </>
      ) : (
        <div className="w-full">{page(look === 'dark')}</div>
      )}
    </div>
  );
}

function DaySketch() {
  return (
    <div
      aria-hidden="true"
      className="flex h-[120px] flex-col gap-1.5 rounded-lg bg-slate-50 p-3 dark:bg-slate-950"
    >
      <div className="flex items-center gap-1.5">
        <WorkspaceIcon size={14} />
        <div className="h-1.5 w-12 rounded-full bg-slate-300 dark:bg-slate-600" />
      </div>
      <div className="h-2.5 w-2/5 rounded-full bg-slate-800 dark:bg-slate-200" />
      <div className="h-4 rounded-md bg-white shadow-[0_0_0_1px_#e2e8f0] dark:bg-slate-900 dark:shadow-[0_0_0_1px_#334155]" />
      <div className="grid flex-1 grid-cols-4 gap-1.5">
        {APPS.slice(0, 3).map((app) => (
          <div
            key={app}
            className="flex items-end rounded-md bg-white p-1 shadow-[0_0_0_1px_#e2e8f0] dark:bg-slate-900 dark:shadow-[0_0_0_1px_#334155]"
          >
            <AppIcon app={app} size={14} />
          </div>
        ))}
        <div className="rounded-md bg-white shadow-[0_0_0_1px_#e2e8f0] dark:bg-slate-900 dark:shadow-[0_0_0_1px_#334155]" />
      </div>
    </div>
  );
}

function PlainSketch() {
  return (
    <div
      aria-hidden="true"
      className="flex h-[120px] items-center justify-center rounded-lg bg-white dark:bg-slate-950"
    >
      <div className="h-5 w-3/5 rounded-full border border-slate-300 dark:border-slate-600" />
    </div>
  );
}

function Tip({ keys, text }: { keys: string; text: string }) {
  return (
    <li className="flex flex-col items-start gap-1.5 rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
      <Kbd>{keys}</Kbd>
      <span className="text-slate-700 dark:text-slate-300">{text}</span>
    </li>
  );
}
