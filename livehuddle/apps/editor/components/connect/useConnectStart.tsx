'use client';

// Connect File on a start screen (liveworkspace/docs/specs/004-index/connected-tabs.md "Connecting"): it opens Connect
// File's wizard (Work Tracker 1842), the one dialog every editor shares, loaded only once the entry is pressed, so the
// start screen's first paint waits for nothing. Offered only where connecting can work: signed in, the space on the
// server, and a session that may change its tabs (not a tab-scoped link's, an embed's or a Participant's). livehuddle
// has no workbench surface, and no Connect a File on its tab bar yet, so this is its one way in. The start component
// draws `dialog` beside its panel.
import { carryToExplorer } from '@liveworkspace/workbench/lib/offline-carry';
import { useConnectFileDialog } from '@liveworkspace/workbench/components/connect/useConnectedTabActions';
import type { ReactNode } from 'react';
import { useOptionalEditorContext } from '@/app/document/[id]/EditorContext';
import { useIsOfflineDocument } from '@/hooks/persistence/useIsOfflineDocument';

export type ConnectStart = { open: () => void; dialog: ReactNode };

function useConnectHost() {
  const ctx = useOptionalEditorContext();
  const offline = useIsOfflineDocument(ctx?.documentId ?? null);
  if (!ctx) return undefined;
  const {
    accountUserId,
    documentId,
    isStructureReadOnly,
    embedMode,
    sessionShareCode,
    connectedTabs,
    activeTab,
    tabs,
  } = ctx;
  if (!accountUserId || !documentId || offline || isStructureReadOnly || embedMode)
    return undefined;
  return {
    hostId: documentId,
    hostKind: 'space',
    hostApp: 'livehuddle' as const,
    ...(ctx.documentName ? { hostTitle: ctx.documentName } : {}),
    // Its owner or a member of its team opens it without a link: they manage its links, which both ways needs.
    hostManaged: sessionShareCode === null,
    connected: connectedTabs.connected,
    grant: connectedTabs.grant,
    newTabId: () => crypto.randomUUID(),
    addConnectedTab: connectedTabs.addConnectedTab,
    onConnected: connectedTabs.showConnected,
    onGoTo: connectedTabs.goTo,
    // Nothing recent: the Explorer, where every file is.
    onOpenExplorer: () => window.location.assign(carryToExplorer('/explorer')),
    // The empty tab this start is on gives way to the connected tab, unless it is the space's only tab.
    replacing: tabs.length > 1 ? activeTab.id : undefined,
  };
}

export function useConnectStart(): ConnectStart | undefined {
  const host = useConnectHost();
  const { open, dialog } = useConnectFileDialog(host, undefined, host?.replacing);
  return open ? { open, dialog } : undefined;
}
