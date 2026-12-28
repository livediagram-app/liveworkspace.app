'use client';

// The editor's side of connecting (liveworkspace/docs/specs/004-index/connected-tabs.md "Connecting", "Opening"), once
// for every app: the host's grant, the new connected tab's add (the app's whole-tab save, awaited, so a failure takes
// the connection back), the move to it, and Connect Again on a tab already connected. Each app hands in its own tab
// type's pieces: how it makes a blank tab, saves one whole, and commits its tab list.
import dynamic from 'next/dynamic';
import {
  createElement,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { ConnectionMade } from '@liveworkspace/index-client';
import type { ConnectFilePanelProps } from './ConnectFilePanel';
import { indexClient } from '../../lib/index-client';
import { connectAgain, reverseUnreachedWords } from './connect-again';
import { connectErrorWords } from './connect-words';
import {
  connectedTargets,
  connectionOf,
  followedConnectedTab,
  withConnection,
} from './tab-connection';
import { toastName } from '../../lib/toast-name';

type TabLike = { id: string; name: string };

export type ConnectedTabActionsDeps<T extends TabLike> = {
  tabs: readonly T[];
  // The host's kind in words: "diagram", "plan".
  hostKind: string;
  hostId: string | null;
  // The host's grant (X-Index-Grant) for this session, null when refused or out of reach.
  grantFor: (hostId: string) => Promise<string | null>;
  // A blank tab named `name` (the app's createTab).
  createTab: (name: string) => T;
  // The app's whole-tab save (`PUT /api/<items>/:id/tabs/:tabId`), throwing when it fails.
  saveTab: (tab: T) => Promise<unknown>;
  commitTabs: (map: (tabs: T[]) => T[]) => void;
  // A tab made here has no server content to fetch.
  markTabLoaded: (id: string) => void;
  // Make a tab the open one, as the tab bar's press does (the selection cleared).
  openTab: (id: string) => void;
  toast: {
    info: (message: string) => void;
    success: (message: string) => void;
    error: (message: string) => void;
  };
  client?: Parameters<typeof connectAgain>[0]['client'];
};

export function useConnectedTabActions<T extends TabLike>(deps: ConnectedTabActionsDeps<T>) {
  const {
    tabs,
    hostKind,
    hostId,
    grantFor,
    createTab,
    saveTab,
    commitTabs,
    markTabLoaded,
    openTab,
    toast,
    client = indexClient,
  } = deps;

  // Stable across renders (an app hands in a fresh arrow each time), so an open in flight is not restarted.
  const grantForRef = useRef(grantFor);
  useLayoutEffect(() => {
    grantForRef.current = grantFor;
  });
  const grant = useCallback(
    () => (hostId ? grantForRef.current(hostId) : Promise.resolve(null)),
    [hostId],
  );

  // The Connect list's add: a new tab `tabId` at the end of the bar holding the connection, saved before it shows.
  // `replacing`: the empty tab the start screen was on, which the connected tab takes the place of (one commit, so
  // undo brings it back), so a tab added only to connect a file leaves no blank tab behind. A tab someone else began
  // to fill while the connection was made is no longer that empty tab, and stays.
  const addConnectedTab = async (made: ConnectionMade, tabId: string, replacing?: string) => {
    const tab = withConnection({ ...createTab(made.name), id: tabId }, made.connection);
    const blank = JSON.stringify(tabs.find((t) => t.id === replacing));
    await saveTab(tab);
    commitTabs((ts) => [
      ...(replacing && ts.length > 1
        ? ts.filter((t) => t.id !== replacing || JSON.stringify(t) !== blank)
        : ts),
      tab,
    ]);
    markTabLoaded(tabId);
  };

  // Connected: the new tab opens (ready, nothing navigates), and a both-ways connect whose other file was out of reach
  // says so; the host's tab stands.
  const showConnected = (tabId: string, made: ConnectionMade) => {
    openTab(tabId);
    if (made.reverse?.state === 'unreached') {
      toast.info(reverseUnreachedWords(toastName(made.name) ?? 'The other file'));
    }
  };

  // The tabs being connected again: a second press meanwhile would make a second connection, and whichever tab save
  // landed last could hold the one the index had already replaced.
  const mending = useRef(new Set<string>());
  const connectAgainTab = async (tabId: string) => {
    const tab = tabs.find((t) => t.id === tabId);
    const connection = connectionOf(tab);
    if (!tab || !connection || !hostId || mending.current.has(tabId)) return;
    mending.current.add(tabId);
    try {
      const made = await connectAgain({
        client,
        hostId,
        grant,
        tabId,
        connection,
        addTab: async (answer) => {
          // A tab with a name of its own keeps it: the answered name is the target's, held beside it.
          await saveTab(withConnection(followedConnectedTab(tab, answer.name), answer.connection));
          commitTabs((ts) =>
            ts.map((t) =>
              t.id === tabId
                ? withConnection(followedConnectedTab(t, answer.name), answer.connection)
                : t,
            ),
          );
        },
      });
      toast.success(`${toastName(made.name) ?? 'The file'} is connected again.`);
    } catch (error) {
      // Named by its tab, so the refusal says which connection it was in the notification list.
      const name = toastName(tab.name);
      const words = connectErrorWords(error, hostKind);
      toast.error(name ? `${name}: ${words}` : words);
    } finally {
      mending.current.delete(tabId);
    }
  };

  const connected = useMemo(() => connectedTargets(tabs), [tabs]);

  return { grant, connected, addConnectedTab, showConnected, connectAgainTab, goTo: openTab };
}

// Connect File's wizard (connected-tabs.md "From the tab bar", "Connecting"), once for every app, from the tab bar's
// Connect a File and the start screen's Connect File alike: Create Something New, or the Connect list, in a centred
// dialog (a tall sheet on a phone) loaded the first time it is opened. A file connected there becomes a new tab at the
// end of the bar, which opens, and closing the dialog leaves nothing behind. `host` is the app's
// where-connecting-can-work answer (undefined elsewhere, so `open` is too); `onOpen` counts the press; `replacing` is
// the empty start tab the connected tab takes the place of (the start screen's, unless it is the only tab), none from
// the tab bar.
const ConnectFileDialog = dynamic(
  () => import('./ConnectFileDialog').then((m) => m.ConnectFileDialog),
  { ssr: false },
);

export type ConnectFileHost = Omit<ConnectFilePanelProps, 'addTab'> & {
  addConnectedTab: (made: ConnectionMade, tabId: string, replacing?: string) => Promise<void>;
};

export function useConnectFileDialog(
  host: ConnectFileHost | undefined,
  onOpen?: () => void,
  replacing?: string,
): { open: (() => void) | undefined; dialog: ReactNode } {
  const [shown, setShown] = useState(false);
  if (!host) return { open: undefined, dialog: null };
  const { addConnectedTab, ...panel } = host;
  return {
    open: () => {
      onOpen?.();
      setShown(true);
    },
    dialog: shown
      ? createElement(ConnectFileDialog, {
          ...panel,
          addTab: (made: ConnectionMade, tabId: string) =>
            replacing === undefined
              ? addConnectedTab(made, tabId)
              : addConnectedTab(made, tabId, replacing),
          onClose: () => setShown(false),
        })
      : null,
  };
}
