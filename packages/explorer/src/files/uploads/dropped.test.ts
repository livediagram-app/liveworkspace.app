import { describe, expect, it } from 'vitest';
import { filesOfDrop } from './drop-files';
import { isFilesDrag, takeDropped } from './dropped';

const file = (name: string) => new File(['x'], name);
const entry = (name: string) =>
  ({
    name,
    isDirectory: false,
    file: (ok: (f: File) => void) => ok(file(name)),
  }) as unknown as FileSystemEntry;
const unreadable = {
  name: 'gone.pdf',
  isDirectory: false,
  file: (_: unknown, no: () => void) => no(),
} as unknown as FileSystemEntry;
// A browser lists a folder a batch at a time, then an empty one.
const folder = (name: string, batches: FileSystemEntry[][]) => {
  const left = [...batches];
  return {
    name,
    isDirectory: true,
    createReader: () => ({
      readEntries: (ok: (e: FileSystemEntry[]) => void) => ok(left.shift() ?? []),
    }),
  } as unknown as FileSystemDirectoryEntry;
};
const transfer = (parts: { kind?: string; file?: File; entry?: unknown }[]) =>
  ({
    files: [],
    items: parts.map((p) => ({
      kind: p.kind ?? 'file',
      getAsFile: () => p.file ?? null,
      webkitGetAsEntry: () => p.entry ?? null,
    })),
  }) as unknown as DataTransfer;

describe('a drop from the computer', () => {
  it('is files alone: a picture pulled off a page carries its address too', () => {
    expect(isFilesDrag({ types: ['Files'] })).toBe(true);
    expect(isFilesDrag({ types: ['Files', 'text/html'] })).toBe(false);
    expect(isFilesDrag({ types: ['text/uri-list', 'Files'] })).toBe(false);
    expect(isFilesDrag({ types: ['application/x-liveworkspace-item'] })).toBe(false);
    expect(isFilesDrag(null)).toBe(false);
  });

  it('takes files and folders apart, and leaves text out', () => {
    const plan = file('Plan.pdf');
    const site = folder('Site', []);
    const taken = takeDropped(transfer([{ file: plan }, { entry: site }, { kind: 'string' }, {}]));
    expect(taken).toEqual({ files: [plan], folders: [site] });
  });

  it('falls back to the plain list where a browser gives no items', () => {
    const plan = file('Plan.pdf');
    expect(takeDropped({ files: [plan] } as unknown as DataTransfer).files).toEqual([plan]);
  });

  it('sends the files straight inside a folder, every batch, without the computer’s own', async () => {
    const site = folder('Site', [
      [entry('a.jpg'), entry('.DS_Store'), entry('Thumbs.db'), entry('desktop.ini')],
      [entry('b.jpg'), unreadable],
    ]);
    const found = await filesOfDrop({ files: [file('Plan.pdf')], folders: [site] });
    expect(found.files.map((f) => f.name)).toEqual(['Plan.pdf', 'a.jpg', 'b.jpg']);
    expect(found.deeper).toBe(false);
  });

  it('says when a folder held folders of its own', async () => {
    const site = folder('Site', [[entry('a.jpg'), folder('Deep', [[entry('b.jpg')]])]]);
    const found = await filesOfDrop({ files: [], folders: [site] });
    expect(found.files.map((f) => f.name)).toEqual(['a.jpg']);
    expect(found.deeper).toBe(true);
  });

  it('counts a folder that cannot be listed as empty', async () => {
    const shut = {
      createReader: () => ({ readEntries: (_: unknown, no: () => void) => no() }),
    } as unknown as FileSystemDirectoryEntry;
    expect(await filesOfDrop({ files: [], folders: [shut] })).toEqual({ files: [], deeper: false });
  });
});
