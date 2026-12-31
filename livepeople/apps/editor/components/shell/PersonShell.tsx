'use client';

// The frame around a person's page: who it is and who can see it above, the views below.
import { lucideGlyph, prefersReducedMotion, Tooltip } from '@liveworkspace/ui';
import {
  lucideBell,
  lucideLock,
  lucideSearch,
  lucideSettings,
  lucideShare2,
  lucideUsers,
  lucideMonitor,
} from '@liveworkspace/icons/lucide';
import { AuthControls } from '@liveworkspace/workbench/components/chrome/AuthControls';
import { ExplorerMenuButtons } from '@liveworkspace/workbench/components/chrome/phone-apps/ExplorerMenuButtons';
import {
  shareStateOf,
  shareStatesLabel,
  type ShareState,
} from '@liveworkspace/workbench/components/chrome/share-states';
import { usePublishPhoneApps } from '@liveworkspace/workbench/components/chrome/phone-apps/phone-apps-store';
import { useEditorInbox } from '@liveworkspace/workbench/components/chrome/useEditorInbox';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { useItemShareState } from '@liveworkspace/workbench/hooks/persistence/useItemShareState';
import { explorerHref } from '@liveworkspace/workbench/lib/explorer-href';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { useOpenItem } from '@liveworkspace/explorer/open-item';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { track } from '@/lib/telemetry';
import { MoreMenu, useMoreRows } from '../person/Banner';
import { useCan, usePersonPage, VIEWS, type View } from '../person/context';
import type { Command } from '../panels/SearchPanel';

const Explorer = dynamic(() => import('../panels/Explorer').then((m) => m.Explorer), {
  ssr: false,
});
const SearchPanel = dynamic(() => import('../panels/SearchPanel').then((m) => m.SearchPanel), {
  ssr: false,
});
const SettingsDialog = dynamic(
  () => import('../settings/SettingsDialog').then((m) => m.SettingsDialog),
  { ssr: false },
);

export const VIEW_WORDS: Readonly<Record<View, string>> = {
  timeline: 'Timeline',
  year: 'Year',
  dashboard: 'Dashboard',
  performance: 'Performance',
};

const LockIcon = lucideGlyph(lucideLock, 12);
const TeamIcon = lucideGlyph(lucideUsers, 12);
const HereIcon = lucideGlyph(lucideMonitor, 12);
const ShareIcon = lucideGlyph(lucideShare2, 18);
const SearchIcon = lucideGlyph(lucideSearch, 17);
const SettingsIcon = lucideGlyph(lucideSettings, 17);
const InboxIcon = lucideGlyph(lucideBell, 17);

const WHO_SEES = {
  private: {
    word: 'Private',
    Glyph: LockIcon,
    tint: 'bg-good text-good-ink',
    says: 'Only you can open this.',
  },
  team: {
    word: 'Team',
    Glyph: TeamIcon,
    tint: 'bg-blue text-blue-ink',
    says: 'Everyone in the team can open this.',
  },
  shared: {
    word: 'Shared',
    Glyph: ShareIcon,
    tint: 'bg-okay text-okay-ink',
    says: 'Anyone with a pass can open this.',
  },
  offline: {
    word: 'This Browser',
    Glyph: HereIcon,
    tint: 'bg-slate text-slate-ink',
    says: 'Kept only in this browser.',
  },
} as const;

/** Who can open them. The index is asked again as the Explorer or a dialog closes, since either can move someone into a
 *  team, and the file's own answer may be a minute behind. Where the two differ, the wider one is said. */
function useShareState(moving: boolean) {
  const { person, as, offline, over } = usePersonPage();
  const [shareable, setShareable] = useState(!!as.shareCode);
  useItemShareState({
    itemId: person.id,
    serverStored: !offline,
    sessionShareCode: as.shareCode ?? null,
    shareDialogOpen: over?.kind === 'share',
    setShareable,
  });
  const password = useCallback(() => as.password ?? null, [as.password]);
  const item = useOpenItem(indexClient, person.id, as.shareCode ?? null, password, {
    offline,
    open: !moving && !over,
  });
  const team = person.teamId !== null || !!item?.teamId;
  return shareStateOf(shareable, { team, offline, community: false });
}

function Visibility({ state, onOpen }: { state: ShareState; onOpen: () => void }) {
  const can = useCan();
  const { word, Glyph, tint, says } = WHO_SEES[state === 'community' ? 'shared' : state];
  const pill = `flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold tracking-[0.8px] uppercase ${tint}`;
  return can('share') ? (
    <Tooltip label={says}>
      <button
        type="button"
        aria-label={`${word}. ${says} Share`}
        onClick={onOpen}
        className={`relative cursor-pointer touch-target-y focus-visible:outline-2 focus-visible:outline-own-ink ${pill}`}
      >
        <Glyph aria-hidden />
        <span className="max-sm:hidden">{word}</span>
      </button>
    </Tooltip>
  ) : (
    <span className={pill}>
      <Glyph aria-hidden />
      <span className="max-sm:sr-only">{word}</span>
      <span className="sr-only">{says}</span>
    </span>
  );
}

/** On a phone the chosen view's tab may sit past the edge. */
const intoView = (tab: HTMLElement | null) =>
  tab?.scrollIntoView({ block: 'nearest', inline: 'nearest' });

const FOOT =
  'relative flex h-10 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm font-medium text-body hover:bg-card hover:text-ink focus-visible:outline-2 focus-visible:outline-own-ink max-lg:size-11 max-lg:justify-center max-lg:px-0';

export function PersonShell({ children }: { children: ReactNode }) {
  const { person, as, offline, view, setView, open, over } = usePersonPage();
  const can = useCan();
  const [explorer, setExplorer] = useState<HTMLElement | null>(null);
  const shareState = useShareState(explorer !== null);
  const phone = useIsMobileViewport();
  usePublishPhoneApps(
    {
      itemName: person.name,
      shareWords: shareStatesLabel([shareState]),
      showShare: can('share'),
      onOpenShare: () => open({ kind: 'share' }),
      copying: false,
      hasCall: false,
      offline,
      onOpenAccount: () => setSettings({ category: 'account' }),
    },
    phone,
  );
  const inbox = useEditorInbox('livepeople');
  const [searching, setSearching] = useState(false);
  const [settings, setSettings] = useState<{ category: string | null } | null>(null);
  const rows = useMoreRows();

  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        setSearching((on) => !on);
      }
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, []);

  const command = (name: string, run: () => void, keywords = ''): Command => ({
    id: name,
    name,
    keywords,
    run,
  });
  const commands: Command[] = [
    ...(can('edit')
      ? [
          command('Log Catchup', () => open({ kind: 'catchup', id: null }), 'new 1:1 one to one'),
          command(
            'Add Performance',
            () => open({ kind: 'record', record: 'performance', id: null }),
            'good bad',
          ),
          command('Add Meeting', () => open({ kind: 'record', record: 'meeting', id: null })),
        ]
      : []),
    ...(can('share') ? [command('Share', () => open({ kind: 'share' }), 'pass link team')] : []),
    ...rows.flat().map((row) => command(row.label, () => open(row.over))),
    ...VIEWS.map((name) => command(`Go to ${VIEW_WORDS[name]}`, () => setView(name))),
    command('Settings', () => setSettings({ category: null }), 'preferences dark email'),
    command('Add a New Person', () => window.location.assign('/new'), 'create'),
  ];

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-card text-ink">
      <header className="flex h-[68px] shrink-0 items-stretch border-b border-edge bg-card max-sm:h-[61px]">
        <div className="flex min-w-0 flex-1 basis-0 items-center pl-3 max-sm:flex-none max-sm:pl-1.5">
          <ExplorerMenuButtons
            app="livepeople"
            open={explorer !== null}
            onToggle={(button) => setExplorer((now) => (now ? null : button))}
            itemId={person.id}
            inbox={inbox}
            wordmarkClassName="hidden md:inline"
          />
        </div>
        <div className="flex min-w-0 items-center gap-2.5 px-3 max-sm:flex-1">
          <h1 className="truncate text-lg font-medium text-ink max-sm:text-base">{person.name}</h1>
          <Visibility state={shareState} onOpen={() => open({ kind: 'share' })} />
        </div>
        <div className="flex flex-1 basis-0 items-stretch justify-end max-sm:flex-none">
          {can('share') ? (
            <button
              type="button"
              onClick={() => open({ kind: 'share' })}
              className="flex w-20 cursor-pointer flex-col items-center justify-center gap-1 border-l border-edge text-[13px] font-medium text-body hover:bg-inner hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-own-ink max-sm:w-16"
            >
              <ShareIcon aria-hidden />
              Share
            </button>
          ) : null}
          <div className="w-20 border-l border-edge max-sm:hidden">
            <AuthControls onOpenAccount={() => setSettings({ category: 'account' })} />
          </div>
        </div>
      </header>
      <main
        id="person"
        tabIndex={-1}
        data-person-backdrop={person.details.style.backdrop}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto outline-none"
      >
        <div className="mx-auto flex w-full max-w-[2560px] flex-1 flex-col">{children}</div>
      </main>
      <footer className="flex h-[60px] shrink-0 items-center gap-0.5 border-t border-edge bg-foot px-5 max-sm:px-2 pb-[env(safe-area-inset-bottom)]">
        <nav
          aria-label="Views"
          className="flex min-w-0 flex-1 items-end self-stretch overflow-x-auto [scrollbar-width:none]"
        >
          {VIEWS.map((name) => {
            const on = name === view;
            return (
              <div
                key={name}
                ref={on ? intoView : undefined}
                className={`flex h-12 shrink-0 items-center rounded-t-xl border border-b-0 ${on ? 'border-edge bg-card' : 'border-transparent hover:bg-card/60'}`}
              >
                <a
                  href={name === 'timeline' ? '#' : `#v=${name}`}
                  aria-current={on ? 'page' : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    if (on)
                      document.getElementById('person')?.scrollTo({
                        top: 0,
                        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
                      });
                    else setView(name);
                  }}
                  className={`flex h-full items-center rounded-t-xl text-[15px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-own-ink ${on ? 'pr-1 pl-5 font-semibold text-own-ink' : 'px-5 font-medium text-body'}`}
                >
                  {VIEW_WORDS[name]}
                </a>
                {on ? <MoreMenu look="icon" /> : null}
              </div>
            );
          })}
        </nav>
        <button
          type="button"
          aria-label="Search"
          onClick={() => setSearching(true)}
          className={`${FOOT} max-sm:hidden`}
        >
          <SearchIcon aria-hidden />
          <span className="max-lg:hidden">Search</span>
        </button>
        <button
          type="button"
          aria-label="Settings"
          onClick={() => setSettings({ category: null })}
          className={`${FOOT} max-sm:hidden`}
        >
          <SettingsIcon aria-hidden />
          <span className="max-lg:hidden">Settings</span>
        </button>
        {as.who.id ? (
          <a
            href={explorerHref('inbox')}
            aria-label={inbox.label('Inbox')}
            onClick={() => track('UI', 'Opened', 'Inbox')}
            className={FOOT}
          >
            <InboxIcon aria-hidden />
            <span className="max-lg:hidden">Inbox</span>
            {inbox.count ? (
              <span
                aria-hidden
                className="flex h-5 min-w-5 items-center justify-center rounded-full bg-own-fill px-1.5 text-xs font-bold text-own-on max-lg:absolute max-lg:top-0.5 max-lg:right-0.5"
              >
                <span className="text-optical-centre">
                  {inbox.count > 99 ? '99+' : inbox.count}
                </span>
              </span>
            ) : null}
          </a>
        ) : null}
      </footer>
      {inbox.notices}
      {explorer ? <Explorer anchor={explorer} onClose={() => setExplorer(null)} /> : null}
      {searching && !over ? (
        <SearchPanel commands={commands} onClose={() => setSearching(false)} />
      ) : null}
      {settings ? (
        <SettingsDialog category={settings.category} onClose={() => setSettings(null)} />
      ) : null}
    </div>
  );
}
