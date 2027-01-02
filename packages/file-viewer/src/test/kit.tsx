// What the viewer's tests share: files, a client that answers them, and a window of a width.
import { useState } from 'react';
import { render } from '@testing-library/react';
import { vi } from 'vitest';
import type { FileSummary } from '@liveworkspace/files';
import type { FilesClient } from '@liveworkspace/files/client';
import { FileViewer } from '../FileViewer';
import type { FileViewerActions, FileViewerProps, ViewerFile } from '../types';

export const fileOf = (
  id: string,
  name: string,
  file: Partial<FileSummary> = {},
  more: Partial<ViewerFile> = {},
): ViewerFile => ({
  id,
  name,
  file: { size: 2048, group: 'other', ...file },
  access: 'edit',
  addedBy: 'Maya Osei',
  addedAt: Date.UTC(2026, 11, 9, 12),
  folder: 'Mill Lane',
  openTo: 'Everyone in Harbour',
  ...more,
});

export const FILES: ViewerFile[] = [
  fileOf('pdf', 'Contract.pdf', { group: 'pdf', pages: 3 }),
  fileOf('roof', 'Roof.jpg', { group: 'image', width: 4000, height: 3000 }),
  fileOf('ridge', 'Ridge.jpg', { group: 'image' }),
  fileOf('film', 'Walk.mp4', { group: 'video', width: 1280, height: 720, durationMs: 102_000 }),
  fileOf('call', 'Client Call.m4a', { group: 'audio', durationMs: 60_000 }),
  fileOf('code', 'damp.json', { group: 'text' }),
  fileOf('model', 'Model.skp'),
];

/** A client whose addresses count up: `/bytes/<id>/<n>`. */
export function fakeClient(texts: Record<string, { text: string; cut?: boolean }> = {}) {
  const asked: Record<string, number> = {};
  return {
    address: vi.fn<FilesClient['address']>(async (id, _share, again) => {
      if (!asked[id] || again) asked[id] = (asked[id] ?? 0) + 1;
      return { url: `/bytes/${id}/${asked[id]}`, expiresAt: Date.now() + 1e9 };
    }),
    text: vi.fn<FilesClient['text']>(async (id) => ({
      text: texts[id]?.text ?? '{ "a": 1 }',
      cut: texts[id]?.cut ?? false,
    })),
    download: vi.fn<FilesClient['download']>(async () => undefined),
    upload: vi.fn<FilesClient['upload']>(),
    describe: vi.fn<FilesClient['describe']>(),
  } satisfies FilesClient;
}

export const allActions = () =>
  ({
    onShare: vi.fn(),
    onRename: vi.fn(),
    onMove: vi.fn(),
    onCopyLink: vi.fn(),
    onOpenInNewTab: vi.fn(),
    onDelete: vi.fn(),
  }) satisfies FileViewerActions;

/** The viewer as a host holds it: `onMove` changes the file shown, `onClose` takes it away. */
export function openViewer(openId: string, props: Partial<FileViewerProps> = {}) {
  const client = (props.client ?? fakeClient()) as ReturnType<typeof fakeClient>;
  const actions = (props.actions ?? allActions()) as ReturnType<typeof allActions>;
  const onClose = vi.fn();
  const moved = vi.fn();
  function Host({ files = props.files ?? FILES }: { files?: readonly ViewerFile[] }) {
    const [id, setId] = useState<string | null>(openId);
    return id === null ? null : (
      <FileViewer
        {...props}
        files={files}
        openId={id}
        client={client}
        actions={actions}
        onMove={(next) => {
          moved(next);
          setId(next);
        }}
        onClose={() => {
          onClose();
          setId(null);
        }}
      />
    );
  }
  const view = render(<Host />);
  return {
    client,
    actions,
    onClose,
    moved,
    withFiles: (files: readonly ViewerFile[]) => view.rerender(<Host files={files} />),
    ...view,
  };
}

/** A window `width` px wide, its pointer a finger or a mouse. */
export function windowOf(width: number, touch = false): void {
  vi.stubGlobal('matchMedia', (query: string) => {
    const max = /max-width:\s*([\d.]+)px/.exec(query)?.[1];
    const min = /min-width:\s*([\d.]+)px/.exec(query)?.[1];
    const matches = query.includes('coarse')
      ? touch
      : max
        ? width <= Number(max)
        : min
          ? width >= Number(min)
          : false;
    return { matches, media: query, addEventListener: () => {}, removeEventListener: () => {} };
  });
}
