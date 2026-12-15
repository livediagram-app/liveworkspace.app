'use client';

// Connect File, from the page tree (docs/specs/030-knowledgebase/links-and-embeds.md "Connected files in the
// sidebar"): the shared Connect File wizard (liveworkspace/docs/specs/004-index/connected-tabs.md "The Connect File
// wizard", Work Tracker 1814), where Create Something New makes a file of any app beside the knowledgebase and Connect
// an Existing File is the shared Connect list (Recent, Find a file, the role, both ways). Either makes the connection
// at the index, then adds the file's row to the tree through the editor's whole-tab save (a failed save takes the
// connection back, and a file made for it goes too), and the dialog closes. A file already in the sidebar says
// Connected, and picking it goes to its row. Loaded only once Connect File is chosen, never with the editor.
import type { ConnectionMade } from '@liveworkspace/index-client';
import {
  ConnectFileDialog as SharedConnectFileDialog,
  type ConnectFileDialogProps as SharedProps,
} from '@liveworkspace/workbench/components/connect/ConnectFileDialog';

type ConnectFileDialogProps = {
  hostId: string;
  // The knowledgebase's name: a new file is named after it ("Handbook Diagram").
  hostTitle?: string;
  // The person may manage the knowledgebase's links (its owner, or a member of its team): both ways needs it.
  hostManaged: boolean;
  // The files already in the sidebar: item id to the row holding it.
  connected: ReadonlyMap<string, string>;
  // Where the row goes: under this page, or at the top level.
  parentName: string | null;
  grant: () => Promise<string | null>;
  // The row's add: the whole-tab save of a new tab `tabId` holding `made.connection`; throws when it fails.
  addRow: (made: ConnectionMade, tabId: string) => Promise<void>;
  onConnected: (tabId: string, made: ConnectionMade) => void;
  onGoTo: (tabId: string) => void;
  onOpenExplorer: () => void;
  onClose: () => void;
  client?: SharedProps['client'];
};

/** The line under Connect an Existing File: where the row goes. */
export const connectRowLine = (parentName: string | null): string =>
  parentName
    ? `Adds a file from another app under ${parentName}. Clicking it opens the file in a new tab.`
    : 'Adds a file from another app to the sidebar. Clicking it opens the file in a new tab.';

export function ConnectFileDialog({
  hostTitle,
  parentName,
  addRow,
  client,
  ...rest
}: ConnectFileDialogProps) {
  return (
    <SharedConnectFileDialog
      {...rest}
      hostKind="knowledgebase"
      hostApp="liveknowledge"
      {...(hostTitle ? { hostTitle } : {})}
      connectLine={connectRowLine(parentName)}
      newTabId={() => crypto.randomUUID()}
      addTab={addRow}
      {...(client ? { client } : {})}
    />
  );
}
