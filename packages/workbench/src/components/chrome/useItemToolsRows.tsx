'use client';

// History in the footer's Tools (liveworkspace/docs/specs/004-index/footer-tools-menu.md), for the item the editor
// has open: published through the Tools door by each editor's ItemToolsHost, which is mounted with the editor (not
// with the Explorer panel, which mounts only once opened). Nothing is read until History is pressed. Returns the
// dialog to render while one is open; opened from Tools, it draws inside Tools (footer-tools-menu.md "Opening a tool
// inside Tools"). The row always shows where signing in or syncing would make it work (footer-tools-menu.md "Always
// there"), badged Sign In and Sync <Item>, and a press opens that gate first: Sign In leaves for the sign-in page;
// Sync <Item> saves the item to the server and goes on to the tool.
import { useDeferredAuth } from '../providers/deferred-auth';
import { useSavedLook } from './AuthControls';
import { accountAvatarFill, accountInitials } from '../../lib/account-avatar';
import { explorerAccounts } from '../../lib/explorer-accounts';
import { useMemo, useState, type ComponentType, type ReactNode } from 'react';
import {
  ButtonContent,
  buttonClassName,
  leaveToolsWithDialog,
  useDialogDismiss,
} from '@liveworkspace/ui';
import { APP_ITEMS, type AppName } from '@liveworkspace/sites';
import { GateDialog } from '../gate/GateDialog';
import { useAuthHrefs } from './auth-routes';
import {
  ItemHistoryDialog,
  useOpenItem,
  type HistoryExtras,
  type HistoryPin,
} from '@liveworkspace/explorer';
import type { IndexClient } from '@liveworkspace/index-client';
import { lucideGlyph } from '@liveworkspace/ui';
import { lucideHistory } from '@liveworkspace/icons/lucide';
import type { ChromeToolsItem } from './ChromeToolsMenu';
import {
  requestToolsView,
  useItemVersions,
  usePublishToolGate,
  usePublishToolsItems,
  type ToolGate,
} from './tools-door';

const HistoryIcon = lucideGlyph(lucideHistory, 16);

type Teams = Parameters<typeof ItemHistoryDialog>[0]['teams'];

// What History needs to show the open item's past, read only once History is pressed: the item (from the index), the
// person and their teams. The app hands its own `useTeams` (a module function, so the hook order holds).
export type ItemHistoryHost = {
  app: Parameters<typeof ItemHistoryDialog>[0]['app'];
  client: IndexClient;
  itemHref: Parameters<typeof ItemHistoryDialog>[0]['itemHref'];
  viewerId: string | null;
  itemId: string;
  shareCode: string | null;
  sharePassword: () => string | null;
  useTeams: (signedIn: boolean) => Teams;
};

// Each gated tool's name, as the shared Sync and Sign In screens name what asked.
const SIGN_IN = {
  history: { title: 'History' },
  walkthroughs: { title: 'Walkthroughs' },
  publish: { title: 'Publish' },
} as const;
type SignInFor = keyof typeof SIGN_IN;

// An item kept Offline: how to save it to the server (the editor's Sync move), and whether the reader is known yet.
export type ItemToolsOffline = { sync: () => Promise<void>; ready: boolean };

// Snapshots inside History (owner, 2026-11-17): the hook the timeline calls for its Take Snapshot and pinned entries,
// and Snapshots on their own for someone with no timeline to read. The app hands `useHistorySnapshotsHost()` from
// @liveworkspace/snapshots/ui (null without its door), so this package never imports that one.
export type ItemSnapshotsHost = {
  useExtras: () => HistoryExtras;
  Alone: ComponentType<{ onClose: () => void; after?: ReactNode }>;
};

// What the History row opens, from what this person may use: the timeline (with Snapshots in it), Snapshots alone,
// the sign-in or sync gate, or livedocuments' Version History window alone (closing Tools, as it always has).
type HistoryMode = 'timeline' | 'snapshots' | 'gate' | 'versions' | null;

export function historyMode(input: {
  timeline: boolean;
  snapshots: boolean;
  gated: boolean;
  versions: boolean;
}): HistoryMode {
  if (input.timeline) return 'timeline';
  if (input.snapshots) return 'snapshots';
  if (input.gated) return 'gate';
  return input.versions ? 'versions' : null;
}

export function useItemToolsRows({
  app,
  history,
  signedIn,
  offline = null,
  snapshots = null,
  usePins,
}: {
  // The app, whose word for its item the sign-in dialogs use ("this canvas", "this plan").
  app: AppName;
  // The open item's History; null where it is not offered (no item open, or one opened by a share link).
  history: ItemHistoryHost | null;
  // Whether someone is signed in; until they are, the row shows and asks for a sign-in.
  signedIn: boolean;
  // Set while the open item lives Offline: the row shows, badged Sync <Item>, and asks for a sync.
  offline?: ItemToolsOffline | null;
  // Snapshots, for someone who may take them (useHistorySnapshotsHost); null otherwise.
  snapshots?: ItemSnapshotsHost | null;
  // More entries for the timeline (livediagram's changes, Work Tracker 1637): a hook, called while the timeline is open.
  usePins?: () => readonly HistoryPin[];
}): ReactNode {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [gate, setGate] = useState<SignInFor | null>(null);
  // A tool asked for through Sync, opened once the synced item gives it its host.
  const [pending, setPending] = useState<SignInFor | null>(null);
  // livedocuments' Version History, published by its footer (usePublishItemVersions).
  const versions = useItemVersions();
  const guest = !signedIn;
  const noun = APP_ITEMS[app].noun;
  const badges = useMemo(
    () => [...(guest ? ['Sign In'] : []), ...(offline ? [`Sync ${noun}`] : [])],
    [guest, offline, noun],
  );
  const gated = guest || !!offline;
  // The gate, for tools published elsewhere (Walkthroughs): badged the same, and a press opens this gate for them.
  const toolGate = useMemo<ToolGate | null>(
    () => (gated ? { badges, open: (tool) => setGate(tool) } : null),
    [gated, badges],
  );
  usePublishToolGate(toolGate);
  const mode = historyMode({
    timeline: !!history && !gated,
    snapshots: !!snapshots,
    gated,
    versions: !!versions,
  });
  // Synced, History opens as soon as the synced item gives it its host, as it renders.
  if (pending === 'history' && !offline && history) {
    setPending(null);
    setHistoryOpen(true);
  }
  const rows = useMemo<ChromeToolsItem[]>(
    () => [
      ...(mode
        ? [
            {
              id: 'item-history',
              group: 'versions' as const,
              label: 'History',
              description:
                mode === 'snapshots' || (mode === 'timeline' && snapshots)
                  ? 'Snapshots, and who changed what.'
                  : 'Who changed what, and when.',
              icon: <HistoryIcon />,
              inPlace: mode !== 'versions',
              ...(mode === 'gate' ? { badges } : {}),
              onSelect: () =>
                mode === 'gate'
                  ? setGate('history')
                  : mode === 'versions'
                    ? versions?.()
                    : setHistoryOpen(true),
            },
          ]
        : []),
    ],
    [mode, badges, versions, snapshots],
  );
  usePublishToolsItems('item', rows);
  const versionsLink = (close: () => void) =>
    versions ? <VersionsLink open={versions} onLeave={close} /> : null;
  if (gate && gated && (gate !== 'history' || mode === 'gate'))
    return (
      <SignInDialog
        for={gate}
        app={app}
        sync={guest ? null : offline}
        after={gate === 'history' ? versionsLink(() => setGate(null)) : null}
        onSynced={() => {
          // Walkthroughs' own row arrives once the synced item lets it record: Tools opens at it then (FM7).
          if (gate === 'walkthroughs') requestToolsView('walkthroughs');
          // Publish's own pill takes over once the site is synced: nothing to open here.
          else if (gate === 'history') setPending(gate);
          setGate(null);
        }}
        onClose={() => setGate(null)}
      />
    );
  if (!historyOpen) return null;
  const close = () => setHistoryOpen(false);
  if (mode === 'timeline' && history)
    return snapshots ? (
      <OpenItemHistoryWithSnapshots
        host={history}
        snapshots={snapshots}
        usePins={usePins ?? NO_PINS}
        versionsLink={versionsLink(close)}
        onClose={close}
      />
    ) : (
      <OpenItemHistoryWithPins
        host={history}
        usePins={usePins ?? NO_PINS}
        top={versionsLink(close)}
        onClose={close}
      />
    );
  if (mode === 'snapshots' && snapshots) {
    const after =
      guest || versions ? (
        <div className="flex flex-col gap-2">
          {guest ? <AccountLine noun={noun} /> : null}
          {versionsLink(close)}
        </div>
      ) : null;
    return <snapshots.Alone onClose={close} after={after} />;
  }
  return null;
}

const EMPTY_PINS: readonly HistoryPin[] = [];
const NO_PINS = () => EMPTY_PINS;

// The timeline with the app's own pins alone (no Snapshots to take).
function OpenItemHistoryWithPins({
  host,
  usePins,
  top,
  onClose,
}: {
  host: ItemHistoryHost;
  usePins: () => readonly HistoryPin[];
  top: ReactNode;
  onClose: () => void;
}) {
  const pins = usePins();
  return (
    <OpenItemHistory
      host={host}
      top={top ?? undefined}
      pins={pins.length ? pins : undefined}
      onClose={onClose}
    />
  );
}

// The timeline with Snapshots in it: Take Snapshot over it, each snapshot pinned on the rail at its time, beside the
// app's own pins.
function OpenItemHistoryWithSnapshots({
  host,
  snapshots,
  usePins,
  versionsLink,
  onClose,
}: {
  host: ItemHistoryHost;
  snapshots: ItemSnapshotsHost;
  usePins: () => readonly HistoryPin[];
  versionsLink: ReactNode;
  onClose: () => void;
}) {
  const extras = snapshots.useExtras();
  const own = usePins();
  const pins = useMemo(
    () => (own.length ? [...extras.pins, ...own] : extras.pins),
    [extras.pins, own],
  );
  const top =
    extras.top || versionsLink ? (
      <div className="flex flex-col gap-2">
        {extras.top}
        {versionsLink}
      </div>
    ) : undefined;
  return (
    <OpenItemHistory host={host} top={top} action={extras.action} pins={pins} onClose={onClose} />
  );
}

// The History dialog for the open item, its reads made as it opens.
function OpenItemHistory({
  host,
  top,
  action,
  pins,
  onClose,
}: {
  host: ItemHistoryHost;
  top?: ReactNode;
  // Snapshots' Snapshot button, at History's foot.
  action?: ReactNode;
  pins?: HistoryExtras['pins'];
  onClose: () => void;
}) {
  const item = useOpenItem(host.client, host.itemId, host.shareCode, host.sharePassword);
  const teams = host.useTeams(true);
  // Your own face as your account menu draws it (owner, 2026-11-17: History showed a blank person for you).
  const { user } = useDeferredAuth();
  const saved = useSavedLook();
  const viewerLook = useMemo(
    () =>
      user
        ? {
            fill: accountAvatarFill(user, saved),
            initials: accountInitials(user, saved),
            picture: user.picture ?? null,
          }
        : null,
    [user, saved],
  );
  const extras = useMemo<HistoryExtras>(
    () => ({ top, action, pins: pins ?? [] }),
    [top, action, pins],
  );
  if (!item || item.sharedVia) return null;
  return (
    <ItemHistoryDialog
      app={host.app}
      client={host.client}
      itemHref={host.itemHref}
      viewerId={host.viewerId}
      teams={teams}
      item={item}
      extras={extras}
      accounts={explorerAccounts}
      viewerLook={viewerLook}
      onClose={onClose}
    />
  );
}

// livedocuments' Version History from inside History: the window given over to one tab's versions, so History
// closes, and Tools with it, as it opens.
function VersionsLink({ open, onLeave }: { open: () => void; onLeave: () => void }) {
  const dismiss = useDialogDismiss();
  return (
    <button
      type="button"
      data-history-versions=""
      onClick={() => {
        leaveToolsWithDialog();
        dismiss(() => {
          onLeave();
          open();
        });
      }}
      className={buttonClassName({ variant: 'secondary', size: 'sm', className: 'self-start' })}
    >
      <ButtonContent>Open Version History</ButtonContent>
    </button>
  );
}

// Signed out with only Snapshots to show: the rest of History is a sign-in away.
function AccountLine({ noun }: { noun: string }) {
  const { signInHref } = useAuthHrefs();
  return (
    <p data-history-account="" className="text-xs text-slate-600 dark:text-slate-300">
      <a
        href={signInHref}
        className="font-semibold text-brand-700 underline-offset-2 hover:underline dark:text-brand-300"
      >
        Sign In
      </a>{' '}
      to see who changed this {noun.toLowerCase()}, and when.
    </p>
  );
}

// A gated press on History or Walkthroughs: the shared Sync or Sign In screen
// (liveworkspace/docs/specs/011-workbench/sync-and-sign-in-screens.md), naming the tool as what asked. Signed out
// comes first. Sign In leaves for the sign-in page; Sync <Item> saves the item and goes on to the tool.
function SignInDialog({
  for: tool,
  app,
  sync,
  after = null,
  onSynced,
  onClose,
}: {
  for: SignInFor;
  app: AppName;
  // Under the buttons: what works without it (Version History).
  after?: ReactNode;
  // Set when the item needs syncing (and the person is signed in): the gate syncs instead of signing in.
  sync: ItemToolsOffline | null;
  onSynced: () => void;
  onClose: () => void;
}) {
  const title = SIGN_IN[tool].title;
  return sync ? (
    <GateDialog
      kind="sync"
      app={app}
      tool={title}
      onSync={sync.sync}
      ready={sync.ready}
      onSynced={onSynced}
      after={after}
      marker="data-tools-sign-in"
      onClose={onClose}
    />
  ) : (
    <GateDialog
      kind="sign_in"
      app={app}
      tool={title}
      after={after}
      marker="data-tools-sign-in"
      onClose={onClose}
    />
  );
}
