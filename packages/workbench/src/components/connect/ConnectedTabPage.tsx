'use client';

// A connected tab's page, mounted by an editor in the canvas's place (liveworkspace/docs/specs/004-index/connected-tabs.md
// "Opening", "How it looks"). It opens the file only when a person presses Open on the card, under the file's preview.
// However the tab became the open one (a press on the tab, a load, a connect, undo) it waits, ready, so selecting a
// connected tab never sends a reader away by itself. Each open asks the index with the host's grant; its answer picks
// the card, marks the tab broken or mended, and renames the tab to the target's title for an Editor.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { App, IndexClient, TabConnection } from '@liveworkspace/index-client';
import { indexClient } from '../../lib/index-client';
import { getOnline } from '../../lib/online-status';
import { useOnline } from '../../hooks/ui/useOnline';
import { workbench } from '../../bindings';
import { ConnectedTabCard } from './ConnectedTabCard';
import { isBrokenState, type ConnectedTabView } from './connected-tab-view';
import { setConnectedTabBroken } from './connected-tab-store';
import { openConnectedTab, type Navigator } from './open-connected-tab';
import { useConnectedPreview } from './useConnectedPreview';

export type ConnectedTabPageProps = {
  tabId: string;
  // The tab's name: the target's title as last seen.
  name: string;
  connection: TabConnection;
  hostApp: App;
  // The host cannot reach the index (an offline item): connected files open when online.
  offline: boolean;
  // The session may change the host's tabs (`can('edit')`, not tab-scoped): Remove Tab, Connect Again, the rename.
  canEdit: boolean;
  // The host's grant (X-Index-Grant), null when the index refused or could not be reached.
  grant: () => Promise<string | null>;
  onRename: (name: string) => void;
  onRemove: () => void;
  onConnectAgain: () => void;
  className?: string;
  client?: Pick<IndexClient, 'openConnection'>;
  navigate?: Navigator;
};

export function ConnectedTabPage(props: ConnectedTabPageProps) {
  // A new tab or a new connection (Connect Again) starts its page afresh, ready.
  return <Page key={`${props.tabId}:${props.connection.id}`} {...props} />;
}

// Opened in place, the page goes; still here after this long, it never did (Stay on this page, a dropped network).
export const OPEN_IN_PLACE_WAIT_MS = 10_000;

function Page({
  name,
  connection,
  hostApp,
  offline,
  canEdit,
  grant,
  onRename,
  onRemove,
  onConnectAgain,
  className = 'min-h-0 flex-1',
  client = indexClient,
  navigate,
}: ConnectedTabPageProps) {
  // The target's picture on the card (IDX38): asked once per connection, going nowhere.
  const online = useOnline();
  const away = offline || !online;
  const preview = useConnectedPreview({ connection, grant, offline: away, client });
  const [view, setView] = useState<ConnectedTabView>({ state: 'ready' });
  // The latest name and handlers, read when an answer lands rather than when the open began.
  const latest = useRef({ name, canEdit, onRename });
  useEffect(() => {
    latest.current = { name, canEdit, onRename };
  });
  const inFlight = useRef<AbortController | null>(null);
  // An answer that lands after the page went goes nowhere.
  useEffect(() => () => inFlight.current?.abort(), []);
  // Opened in place and still (or again) here: ready once more, never opening for good. Back can bring this very page
  // back as it was left (the browser's back/forward cache).
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (!leaving) return;
    const stay = () => {
      setLeaving(false);
      setView({ state: 'ready' });
    };
    const back = (event: PageTransitionEvent) => {
      if (event.persisted) stay();
    };
    const timer = setTimeout(stay, OPEN_IN_PLACE_WAIT_MS);
    window.addEventListener('pageshow', back);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pageshow', back);
    };
  }, [leaving]);

  const open = useCallback(async () => {
    inFlight.current?.abort();
    if (offline || !getOnline()) {
      // Shown as offline below, and ready again once back online.
      setView({ state: 'ready' });
      return;
    }
    const abort = new AbortController();
    inFlight.current = abort;
    setView({ state: 'opening' });
    workbench.track('Tab', 'Opened', 'Connected');
    const held = await grant();
    if (abort.signal.aborted) return;
    if (!held) {
      setView({ state: 'failed' });
      return;
    }
    const result = await openConnectedTab({
      client,
      connection,
      grant: held,
      hostApp,
      signal: abort.signal,
      ...(navigate ? { navigate } : {}),
    });
    if (abort.signal.aborted) return;
    // An open that got no answer (the network, the rate limit) says nothing of the connection: its mark stays.
    if (result.view.state !== 'failed')
      setConnectedTabBroken(connection.id, isBrokenState(result.view.state));
    setView(result.view);
    if (result.view.state === 'opening') setLeaving(true);
    const answered = result.open?.name;
    const now = latest.current;
    if (answered && now.canEdit && answered !== now.name) now.onRename(answered);
  }, [client, connection, grant, hostApp, navigate, offline]);

  // A linked tab the reader cannot open says so at once (the picture's ask found it), with no Open to press first.
  // Out of reach is said for as long as it lasts, and no longer.
  const shown: ConnectedTabView =
    away && (view.state === 'ready' || view.state === 'failed')
      ? { state: 'offline' }
      : view.state === 'ready' && preview.state === 'locked'
        ? { state: 'locked' }
        : view;
  return (
    <div
      data-connected-tab-page={shown.state}
      className={`relative bg-slate-50 dark:bg-slate-950 ${className}`}
    >
      <ConnectedTabCard
        view={shown}
        name={name}
        app={connection.app}
        canEdit={canEdit}
        away={connection.app !== hostApp}
        preview={preview}
        targetId={connection.itemId}
        onOpen={() => void open()}
        onRetry={() => void open()}
        onRemove={onRemove}
        onConnectAgain={onConnectAgain}
      />
    </div>
  );
}
