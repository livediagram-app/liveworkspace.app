// The file viewer's contract (liveworkspace/docs/specs/006-media/file-viewer.md "The contract"): what a host hands it. It
// names no app, so liveworkspace.app and every app's Explorer open it the same way.

import type { ReactNode } from 'react';
import type { FileSummary } from '@liveworkspace/files';
import type { FilesClient } from '@liveworkspace/files/client';
import type { ShareAccess } from '@liveworkspace/index-client';

export type ViewerFile = {
  id: string;
  name: string;
  file: FileSummary;
  /** `view`: it says View Only, and nothing that changes it is drawn whatever the host hands in. */
  access: 'view' | 'edit';
  addedBy?: string | null;
  addedAt: number;
  folder?: string | null;
  /** "Everyone in Harbour & Pine Builders", for Details' Who Can Open It. */
  openTo?: string | null;
  /** The card's thumbnail as the host already holds it, for the phone's strip. */
  thumb?: ReactNode;
  share?: ShareAccess | null;
};

/** What the host can do with a file. One left out is not drawn. */
export type FileViewerActions = {
  onShare?: (file: ViewerFile) => void;
  onRename?: (file: ViewerFile) => void;
  onMove?: (file: ViewerFile) => void;
  onCopyLink?: (file: ViewerFile) => void;
  onOpenInNewTab?: (file: ViewerFile) => void;
  onDelete?: (file: ViewerFile) => void;
};

export type FileViewerProps = {
  /** The files, in order. */
  files: readonly ViewerFile[];
  /** The one shown. The host holds it, and its address. */
  openId: string;
  client: FilesClient;
  /** Previous and next: the host changes `openId`. */
  onMove: (id: string) => void;
  /** Close it: by any way of closing, and when the file shown leaves the list. */
  onClose: () => void;
  /** Its Help: the host app's help link in its `header` look. */
  help?: ReactNode;
  /** More dialogs of the host (share, rename) may open over the viewer. */
  actions: FileViewerActions;
  /** The browser's Back closes it on a touch screen: for a host that gives the file no address of its own. */
  backCloses?: boolean;
};
