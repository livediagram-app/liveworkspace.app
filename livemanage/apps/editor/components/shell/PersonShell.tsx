'use client';

// The frame around a person's page: everyone down the left, Share and your account in the corner, the
// views and the tools below (livemanage/docs/specs/007-editor/screens.md).
import { useSharedSpace } from '@liveworkspace/workbench/hooks/collab/useSharedSpace';
import {
  sayItemOwner,
  useAiSourceScope,
} from '@liveworkspace/workbench/components/ai/ai-source-scope';
import {
  CountBadge,
  BetaBadge,
  prefersReducedMotion,
  safeInlinePadding,
  safeInset,
} from '@liveworkspace/ui';
import { SnapshotsDoorProvider } from '@liveworkspace/snapshots/ui';
import { EditorCornerActions } from '@liveworkspace/workbench/components/chrome/EditorCornerActions';
import { FooterMore } from '@liveworkspace/workbench/components/chrome/FooterMore';
import {
  TAB_BAR_CLASS,
  TAB_LIST_CLASS,
  TAB_NAME_BUTTON_CLASS,
  TAB_NAME_CLASS,
  tabShapeClass,
} from '@liveworkspace/workbench/components/chrome/tab-shape';
import { useVisibilityActions } from '@liveworkspace/workbench/components/chrome/useVisibilityActions';
import { useButtonLabelsSetting } from '@liveworkspace/workbench/hooks/ui/useDockNames';
import { ExplorerMenuButtons } from '@liveworkspace/workbench/components/chrome/phone-apps/ExplorerMenuButtons';
import { useEditorInbox } from '@liveworkspace/workbench/components/chrome/useEditorInbox';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { useItemShareState } from '@liveworkspace/workbench/hooks/persistence/useItemShareState';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { useOpenItem } from '@liveworkspace/explorer/open-item';
import dynamic from 'next/dynamic';
import { isOverdue } from '@livemanage/people';
import { openActions } from '@/lib/person/reading';
import { Fragment, useCallback, useEffect, useState, type ReactNode } from 'react';
import { newBesideHref } from '@/lib/explorer-host';
import { useOfflineMoves } from '@/hooks/persistence/useOfflineMoves';
import { ChromeControls } from '../chrome/ChromeControls';
import { MoreMenu, useMoreRows } from '../person/Banner';
import * as Icon from '../person/icons';
import { useCan, usePersonPage, VIEWS, VIEW_GROUPS, type View } from '../person/context';
import { usePersonSnapshots } from '../person/usePersonSnapshots';
import type { Command } from '../panels/SearchPanel';
import { ItemTools } from './ItemTools';
import { PeopleSidebar } from './PeopleSidebar';
import { usePeopleSidebar } from './usePeopleSidebar';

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

const VIEW_WORDS: Readonly<Record<View, string>> = {
  timeline: 'Timeline',
  year: 'Year',
  files: 'Files',
  actions: 'Actions',
  journeys: 'Journeys',
  performance: 'Performance',
};

/** Who can open them. The index is asked again as the Explorer or a dialog closes, since either can move someone into a
 *  team, and again as a move saves (`moves`), which may be after the Explorer closed. The file's own answer may be a
 *  minute behind. Where the two differ, the wider one is said. */
function useWhoCanOpen(moving: boolean, moves: number) {
  const { person, as, offline, draft, over } = usePersonPage();
  const unlisted = offline || !!draft;
  const [shareable, setShareable] = useState(!!as.shareCode);
  useItemShareState({
    itemId: person.id,
    serverStored: !unlisted,
    sessionShareCode: as.shareCode ?? null,
    shareDialogOpen: over?.kind === 'share',
    setShareable,
  });
  const password = useCallback(() => as.password ?? null, [as.password]);
  const item = useOpenItem(indexClient, person.id, as.shareCode ?? null, password, {
    offline: unlisted,
    open: !moving && !over,
    changes: moves,
  });
  return { shareable, teamId: item?.teamId ?? person.teamId };
}

const VIEW_ICONS: Readonly<Record<View, ReactNode>> = {
  timeline: <Icon.Timeline aria-hidden className="shrink-0" />,
  year: <Icon.Year aria-hidden className="shrink-0" />,
  files: <Icon.Files aria-hidden className="shrink-0" />,
  actions: <Icon.Actions aria-hidden className="shrink-0" />,
  journeys: <Icon.Journey aria-hidden className="shrink-0" />,
  performance: <Icon.Trend aria-hidden size={16} className="shrink-0" />,
};

/** How many actions are still open, in red once any is overdue. */
function OpenCount() {
  const { person, today, draft } = usePersonPage();
  const open = openActions(person);
  if (draft || open.length === 0) return null;
  const late = open.filter(({ action }) => isOverdue(action, today)).length;
  return (
    <CountBadge
      count={open.length}
      size="md"
      background={late ? 'var(--color-bad)' : 'var(--own-tint)'}
      color={late ? 'var(--color-bad-ink)' : 'var(--own-ink)'}
      label={`${open.length} open${late ? `, ${late} overdue` : ''}`}
    />
  );
}

/** On a phone the chosen view's tab may sit past the edge. */
const intoView = (tab: HTMLElement | null) =>
  tab?.scrollIntoView({ block: 'nearest', inline: 'nearest' });

/** Snapshots are offered to everything in the frame, Tools' History among it. */
function WithSnapshots({ children }: { children: ReactNode }) {
  const door = usePersonSnapshots();
  return <SnapshotsDoorProvider door={door}>{children}</SnapshotsDoorProvider>;
}

export function PersonShell({ children }: { children: ReactNode }) {
  const { person, as, offline, draft, view, setView, open, over } = usePersonPage();
  const can = useCan();
  const [explorer, setExplorer] = useState<HTMLElement | null>(null);
  const [moves, setMoves] = useState(0);
  const moved = useCallback(() => setMoves((n) => n + 1), []);
  const { shareable, teamId } = useWhoCanOpen(explorer !== null, moves);
  const phone = useIsMobileViewport();
  useAiSourceScope({
    itemId: offline || draft ? null : person.id,
    teamId: offline || draft ? null : teamId,
    own: person.level === 'owner',
    accountId: offline || draft ? null : as.who.id || null,
  });
  const team = useSharedSpace(teamId) !== null;
  useEffect(() => {
    if (!offline && !draft) sayItemOwner(person.id, person.ownerId);
  }, [offline, draft, person.id, person.ownerId]);
  const labelled = useButtonLabelsSetting();
  const sidebar = usePeopleSidebar();
  const { syncToCloud } = useOfflineMoves();
  const toShare = () => open({ kind: 'share' });
  const visibilityActions = useVisibilityActions({
    manage: can('delete'),
    offline,
    team,
    community: false,
    sync: as.who.id ? () => void syncToCloud(person) : undefined,
    openShare: toShare,
  });
  const inbox = useEditorInbox('livemanage');
  const [searching, setSearching] = useState(false);
  const [settings, setSettings] = useState<{ category: string | null } | null>(null);
  const rows = useMoreRows();

  useEffect(() => {
    if (draft || over) return;
    const press = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        setSearching((on) => !on);
      }
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [draft, over]);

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
          command('Start a Journey', () => open({ kind: 'start-journey' }), 'onboarding plan'),
          command('Add Action', () => open({ kind: 'action', id: null }), 'task to do'),
          command('Add Meeting', () => open({ kind: 'record', record: 'meeting', id: null })),
        ]
      : []),
    ...(can('share') ? [command('Share', () => open({ kind: 'share' }), 'pass link team')] : []),
    ...rows.flat().map((row) => command(row.label, () => open(row.over))),
    ...VIEWS.map((name) => command(`Go to ${VIEW_WORDS[name]}`, () => setView(name))),
    command('Settings', () => setSettings({ category: null }), 'preferences dark email'),
    command(
      'Add a New Person',
      () => window.location.assign(newBesideHref(teamId, offline)),
      'create',
    ),
  ];

  const logo = (
    <>
      <ExplorerMenuButtons
        app="livemanage"
        open={explorer !== null}
        onToggle={(button) => setExplorer((now) => (now ? null : button))}
        itemId={person.id}
        inbox={inbox}
        wordmarkClassName={sidebar.open ? '' : 'hidden'}
      />
      {/* Folded to portraits there is only room for the mark. */}
      {sidebar.open && !phone ? <BetaBadge /> : null}
    </>
  );
  const controls = (
    <ChromeControls
      labelled={labelled && !phone}
      onOpenSearch={() => setSearching(true)}
      onOpenSettings={() => setSettings({ category: null })}
    />
  );

  return (
    <WithSnapshots>
      <div className="flex h-dvh flex-col overflow-hidden bg-card text-ink">
        <div className="relative min-h-0 flex-1">
          {phone ? null : (
            <PeopleSidebar logo={logo} stale={explorer !== null} teamId={teamId} shown={sidebar} />
          )}
          <div
            className="relative flex h-full min-w-0 flex-col"
            style={phone ? undefined : { marginLeft: sidebar.width }}
          >
            {phone ? (
              <div
                data-region="header"
                className="flex h-14 shrink-0 items-center gap-1 border-b border-edge bg-card px-1.5"
              >
                {logo}
                <span className="min-w-0 truncate text-base font-medium text-ink">
                  {person.name}
                </span>
                <MoreMenu />
              </div>
            ) : null}
            {/* Clear of the page's scrollbar, which runs to the top beside it. */}
            <div className={phone ? undefined : 'pr-3'}>
              <EditorCornerActions
                showShare={can('share')}
                shareable={shareable}
                visibility={{ team, offline, community: false }}
                onOpenShare={toShare}
                {...(can('delete') && !offline
                  ? { onTakeOffline: () => open({ kind: 'take-offline' }) }
                  : {})}
                {...(visibilityActions ? { visibilityActions } : {})}
                onOpenAccount={() => setSettings({ category: 'account' })}
                copyDescription=""
                itemName={person.name}
              />
            </div>
            <main
              id="person"
              tabIndex={-1}
              data-person-backdrop={person.details.style.backdrop}
              className="flex min-h-0 flex-1 scroll-pt-40 flex-col overflow-y-auto outline-none"
            >
              <div className="mx-auto flex w-full max-w-[2560px] flex-1 flex-col">{children}</div>
            </main>
            <footer
              data-region="tabs"
              aria-label="Bottom bar"
              style={{
                height: `calc(3rem + ${safeInset('bottom')})`,
                paddingBottom: safeInset('bottom'),
                ...safeInlinePadding('0.75rem'),
              }}
              className={`${TAB_BAR_CLASS} phone:gap-1`}
            >
              <nav
                aria-label="Views"
                className="flex min-w-0 flex-1 items-end self-stretch overflow-x-auto overflow-y-hidden px-1 [scrollbar-width:none]"
              >
                <div className={TAB_LIST_CLASS}>
                  {VIEW_GROUPS.map((group, i) => (
                    <Fragment key={group[0]}>
                      {i > 0 ? (
                        <span
                          aria-hidden
                          className="mx-2 h-5 w-px shrink-0 self-center bg-box/50"
                        />
                      ) : null}
                      {group.map((name) => {
                        const on = name === view;
                        return (
                          <div
                            key={name}
                            ref={on ? intoView : undefined}
                            className={`${tabShapeClass({ active: on, editing: false })} pr-3.5! ${on ? 'text-own-ink' : ''}`}
                          >
                            <a
                              href={name === 'timeline' ? '#' : `#v=${name}`}
                              data-tab-key=""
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
                              className={`${TAB_NAME_BUTTON_CLASS} gap-1.5`}
                            >
                              {VIEW_ICONS[name]}
                              <span className={TAB_NAME_CLASS}>{VIEW_WORDS[name]}</span>
                              {name === 'actions' ? <OpenCount /> : null}
                            </a>
                          </div>
                        );
                      })}
                    </Fragment>
                  ))}
                </div>
              </nav>
              {phone ? <FooterMore>{controls}</FooterMore> : controls}
            </footer>
          </div>
        </div>
        {draft ? null : <ItemTools />}
        {inbox.notices}
        {explorer ? (
          <Explorer anchor={explorer} onMoved={moved} onClose={() => setExplorer(null)} />
        ) : null}
        {searching && !over ? (
          <SearchPanel commands={commands} onClose={() => setSearching(false)} />
        ) : null}
        {settings ? (
          <SettingsDialog category={settings.category} onClose={() => setSettings(null)} />
        ) : null}
      </div>
    </WithSnapshots>
  );
}
