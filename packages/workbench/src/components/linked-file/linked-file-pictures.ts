// A linked file's pictures as the browser draws them (liveworkspace/docs/specs/004-index/linked-files.md "What is drawn"):
// its thumbnail, asked for with the reader's own token and shared by every element showing it, and the address of the
// file itself. Each is loaded before it is handed over, so what is drawn never breaks on the page.
import { withPreviewReader } from '@liveworkspace/media/preview-reader';
import { previewItemPath } from '@liveworkspace/media';
import { workbench } from '../../bindings';
import { filesClient } from '../../lib/files-client';

/** Whether a picture loads: an address that answers, with something the browser draws. */
export function loads(src: string): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = src;
  });
}

// A thumbnail held, while anything draws it.
type Held = { url: Promise<string | null>; users: number };
const held = new Map<string, Held>();

/** The thumbnail's bytes, or null when this reader gets none. `version`: when it was made, so a new one is a new address. */
export async function fetchLinkedThumb(id: string, version: number): Promise<Blob | null> {
  const headers = new Headers();
  const bearer = await workbench.api.currentBearer();
  if (bearer) headers.set('Authorization', `Bearer ${bearer}`);
  const res = await fetch(await withPreviewReader(previewItemPath(id, version), headers), {
    headers,
  });
  if (!res.ok) return null;
  const blob = await res.blob();
  return blob.size > 0 ? blob : null;
}

/** The thumbnail as an address to draw, kept until every taker has called its `release`. */
export function takeLinkedThumb(
  id: string,
  version: number,
): { url: Promise<string | null>; release: () => void } {
  const key = `${id} ${version}`;
  let entry = held.get(key);
  if (!entry) {
    entry = {
      users: 0,
      url: fetchLinkedThumb(id, version).then(
        (blob) => (blob ? URL.createObjectURL(blob) : null),
        () => null,
      ),
    };
    held.set(key, entry);
  }
  const mine = entry;
  mine.users++;
  let released = false;
  return {
    url: mine.url,
    release() {
      if (released) return;
      released = true;
      if (--mine.users > 0) return;
      held.delete(key);
      void mine.url.then((url) => url && URL.revokeObjectURL(url));
    },
  };
}

/** The file's own address, loaded; asked for once more when the one held stopped working. Null when neither loads. */
export async function linkedFileAddress(id: string): Promise<string | null> {
  for (const again of [false, true]) {
    try {
      const { url } = await filesClient.address(id, null, again);
      if (await loads(url)) return url;
    } catch {
      return null;
    }
  }
  return null;
}
