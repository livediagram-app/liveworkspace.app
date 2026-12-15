'use client';

// Connect File on a start screen (liveworkspace/docs/specs/004-index/connected-tabs.md "Connecting"): it opens Connect
// File's wizard, the tab bar's own (Work Tracker 1842), so a phone, whose tab bar is tight, reaches it from an empty tab
// too. The dialog loads only once the entry is pressed, so the start screen's first paint waits for nothing. Offered only
// where connecting can work (useConnectHost). The start component draws `dialog` beside its panel.
import { useConnectFileDialog } from '@liveworkspace/workbench/components/connect/useConnectedTabActions';
import type { ReactNode } from 'react';
import { useConnectHost } from './useConnectHost';

export type ConnectStart = { open: () => void; dialog: ReactNode };

export function useConnectStart(): ConnectStart | undefined {
  const host = useConnectHost();
  // The empty tab this start is on gives way to the connected tab, unless it is the document's only tab.
  const { open, dialog } = useConnectFileDialog(
    host,
    undefined,
    host && host.tabCount > 1 ? host.activeTabId : undefined,
  );
  return open ? { open, dialog } : undefined;
}
