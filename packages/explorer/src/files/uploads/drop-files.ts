// Lists the files of a drop (one-explorer.md "Dropping files in"), fetched with the first one.

import type { Dropped } from './dropped';

// What a computer keeps in a folder for itself.
const isHidden = (name: string) =>
  name.startsWith('.') ||
  name.toLowerCase() === 'thumbs.db' ||
  name.toLowerCase() === 'desktop.ini';

/** Everything to send: the files dropped, and those straight inside each folder dropped. `deeper`: a folder held folders of
 *  its own, which are left out. */
export async function filesOfDrop({
  files,
  folders,
}: Dropped): Promise<{ files: File[]; deeper: boolean }> {
  const out = [...files];
  let deeper = false;
  for (const folder of folders) {
    const entries = await entriesOf(folder);
    for (const entry of entries) {
      if (entry.isDirectory) deeper = true;
      else if (!isHidden(entry.name)) {
        const file = await fileOfEntry(entry as FileSystemFileEntry);
        if (file) out.push(file);
      }
    }
  }
  return { files: out, deeper };
}

/** A folder's entries: a browser gives them a batch at a time, until an empty one. */
async function entriesOf(folder: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> {
  const reader = folder.createReader();
  const out: FileSystemEntry[] = [];
  for (;;) {
    const batch = await new Promise<FileSystemEntry[]>((resolve) =>
      reader.readEntries(resolve, () => resolve([])),
    );
    if (batch.length === 0) return out;
    out.push(...batch);
  }
}

const fileOfEntry = (entry: FileSystemFileEntry): Promise<File | null> =>
  new Promise((resolve) => entry.file(resolve, () => resolve(null)));
