'use client';

// A linked file opened over the editor (liveworkspace/docs/specs/004-index/linked-files.md "Selected"): the Explorer's file
// viewer, with the files of the tab to move between, those this reader can open. It changes nothing of a file: Copy Link
// and Open in New Tab alone, both the file's own address on liveworkspace.app.
import { LazyFileViewer, type ViewerFile } from '@liveworkspace/file-viewer';
import { filePagePath } from '@liveworkspace/files';
import type { LinkedFile } from '@liveworkspace/element-model/linked-file';
import { siteHrefFrom, PLATFORM_SITE } from '@liveworkspace/sites';
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { workbench } from '../../bindings';
import { filesClient } from '../../lib/files-client';
import { useToast } from '../../hooks/ui/useToast';
import { workbenchHelp } from '../primitives/WorkbenchHelp';
import { linkedFileReads } from './linked-file-reads';

export type LinkedFileViewerProps = {
  files: readonly LinkedFile[];
  fileId: string;
  onMove: (fileId: string) => void;
  onClose: () => void;
};

/** A file's own address, from a page on `host`: staging's from a staging page, a dev server's local one from a local. */
export const linkedFileHref = (id: string, host: string): string =>
  siteHrefFrom(PLATFORM_SITE, `${PLATFORM_SITE.url}${filePagePath(id)}`, host);

/** The ones this reader can open, as they are now. The list is the same one until something in it changes. */
function useOpenable(files: readonly LinkedFile[]): readonly ViewerFile[] {
  const ids = files.map((f) => f.id).join('\n');
  const held = useRef<{ key: string; list: readonly ViewerFile[] }>({ key: '', list: [] });
  const subscribe = useCallback(
    (onChange: () => void) => {
      const stops = ids ? ids.split('\n').map((id) => linkedFileReads.watch(id, onChange)) : [];
      return () => stops.forEach((stop) => stop());
    },
    [ids],
  );
  const snapshot = () => {
    const list = (ids ? ids.split('\n') : []).flatMap((id): ViewerFile[] => {
      const read = linkedFileReads.get(id);
      if (read.status !== 'here') return [];
      const { item, file } = read;
      return [
        {
          id,
          name: item.title,
          file,
          access: item.access === 'edit' ? 'edit' : 'view',
          addedAt: item.createdAt,
        },
      ];
    });
    const key = JSON.stringify(list);
    if (held.current.key !== key) held.current = { key, list };
    return held.current.list;
  };
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

export function LinkedFileViewer({ files, fileId, onMove, onClose }: LinkedFileViewerProps) {
  const openable = useOpenable(files);
  useEffect(() => workbench.track('Element', 'Used', 'LinkedFile'), []);
  const toast = useToast();
  if (!openable.some((f) => f.id === fileId)) return null;
  const href = (file: ViewerFile) => linkedFileHref(file.id, window.location.host);
  return (
    <LazyFileViewer
      files={openable}
      openId={fileId}
      client={filesClient}
      onMove={onMove}
      onClose={onClose}
      help={workbenchHelp('uploadedFiles')}
      actions={{
        onCopyLink: (file) =>
          void navigator.clipboard.writeText(href(file)).then(
            () => toast.success('Link copied'),
            () => toast.error('The link could not be copied'),
          ),
        onOpenInNewTab: (file) => void window.open(href(file), '_blank', 'noopener,noreferrer'),
      }}
      backCloses
    />
  );
}
