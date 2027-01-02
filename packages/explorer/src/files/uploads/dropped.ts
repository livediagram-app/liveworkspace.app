// What a drop from the computer holds (one-explorer.md "Dropping files in"). A drop can be read only while its event
// runs, so `takeDropped` takes hold of everything at once and `filesOfDrop` (./drop-files.ts) lists a folder's files after.

export type Dropped = { files: File[]; folders: FileSystemDirectoryEntry[] };

/** Whether a drag is files from the computer: not a picture or a link pulled off a page, which carry text beside. */
export function isFilesDrag(transfer: Pick<DataTransfer, 'types'> | null): boolean {
  if (!transfer) return false;
  const types = Array.from(transfer.types);
  return (
    types.includes('Files') && !types.includes('text/html') && !types.includes('text/uri-list')
  );
}

export function takeDropped(transfer: Pick<DataTransfer, 'items' | 'files'>): Dropped {
  const files: File[] = [];
  const folders: FileSystemDirectoryEntry[] = [];
  const items = Array.from(transfer.items ?? []).filter((item) => item.kind === 'file');
  if (items.length === 0) return { files: Array.from(transfer.files), folders };
  for (const item of items) {
    const entry = item.webkitGetAsEntry?.() ?? null;
    if (entry?.isDirectory) {
      folders.push(entry as FileSystemDirectoryEntry);
      continue;
    }
    const file = item.getAsFile();
    if (file) files.push(file);
  }
  return { files, folders };
}
