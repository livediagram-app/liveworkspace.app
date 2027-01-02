'use client';

// The editor's one answer to an ask for a file (./linked-file-desk): the chooser, and the file's viewer over the editor
// (liveworkspace/docs/specs/004-index/linked-files.md "Selected", "Placing one"). Mounted once, drawing nothing until asked,
// and neither loaded before then.
import { useSyncExternalStore } from 'react';
import { linkedFilesIn, type LinkedFile } from '@liveworkspace/element-model/linked-file';
import { lazyPanel } from '@liveworkspace/ui/lazy-panel';
import { linkedFileDesk } from './linked-file-desk';
import type { LinkedFileChooserProps } from './LinkedFileChooser';
import type { LinkedFileViewerProps } from './LinkedFileViewer';

const Chooser = lazyPanel<Omit<LinkedFileChooserProps, 'client'>>('LinkedFileChooser', async () => {
  const [{ LinkedFileChooser }, { indexClient }] = await Promise.all([
    import('./LinkedFileChooser'),
    import('../../lib/index-client'),
  ]);
  return (props) => <LinkedFileChooser client={indexClient} {...props} />;
});
const Viewer = lazyPanel<LinkedFileViewerProps>('LinkedFileViewer', () =>
  import('./LinkedFileViewer').then((m) => m.LinkedFileViewer),
);

const NONE = () => null;

export type LinkedFileHostProps = {
  // The open tab's.
  elements: readonly { id: string }[];
  // Whoever may put one here.
  canPlace: boolean;
  // Whether this element's file may be changed by this person, as it is now.
  canReplace: (elementId: string) => boolean;
  onPlace: (file: LinkedFile) => void;
  onReplace: (elementId: string, file: LinkedFile) => void;
};

export function LinkedFileHost({
  elements,
  canPlace,
  canReplace,
  onPlace,
  onReplace,
}: LinkedFileHostProps) {
  const ask = useSyncExternalStore(linkedFileDesk.subscribe, linkedFileDesk.get, NONE);
  if (!ask) return null;
  if (ask.kind === 'open')
    return (
      <Viewer
        files={linkedFilesIn(elements)}
        fileId={ask.fileId}
        onMove={linkedFileDesk.show}
        onClose={linkedFileDesk.close}
      />
    );
  const { elementId } = ask;
  // An element deleted or locked meanwhile, by anyone: nothing is left to choose for.
  if (elementId === null ? !canPlace : !canReplace(elementId)) return null;
  return (
    <Chooser
      key={elementId ?? 'new'}
      replacing={elementId !== null}
      onChoose={(file) => (elementId === null ? onPlace(file) : onReplace(elementId, file))}
      onClose={linkedFileDesk.close}
    />
  );
}
