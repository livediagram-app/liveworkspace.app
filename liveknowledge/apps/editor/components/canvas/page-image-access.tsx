'use client';

// Who is asking for a page's picture (docs/specs/007-editor/pages-mode.md "Image
// backgrounds"): the identity and share code the image store needs, handed to the pages by the
// canvas, and the pictures the sheets paint, each fetched once while it is on a page.
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { apiFetchImageBlobUrl, releaseImageBlobUrl } from '@/lib/api-client';

type PageImageAccess = { ownerId: string; documentId: string; shareCode: string | null };

const PageImageAccessContext = createContext<PageImageAccess | null>(null);

export function PageImageAccessProvider({
  access,
  children,
}: {
  access: PageImageAccess | null | undefined;
  children: ReactNode;
}) {
  return (
    <PageImageAccessContext.Provider value={access ?? null}>
      {children}
    </PageImageAccessContext.Provider>
  );
}

/** The image store's access for this canvas; null where it has none (a preview, a test), where a
 *  picture paints as its tone and the Image category offers nothing to pick with. */
function usePageImageAccess(): PageImageAccess | null {
  return useContext(PageImageAccessContext);
}

/** Each gallery picture's blob URL by id: fetched once when it is first wanted (never refetched by a re-render,
 *  nor when another picture comes or goes), revoked once it is not. Inline bytes (`data:` ids) are left to the
 *  caller. */
export function useImageSources(ids: readonly string[]): (imageId: string) => string | undefined {
  const access = usePageImageAccess();
  const key = [...new Set(ids.filter((id) => !id.startsWith('data:')))].sort().join('\n');
  const accessKey = access ? `${access.ownerId}\0${access.documentId}\0${access.shareCode}` : '';
  const [sources, setSources] = useState<ReadonlyMap<string, string>>(new Map());
  // Every id asked for under this access, with its URL once it came.
  const held = useRef(new Map<string, string | null>());
  // A new access (another document, a share code) starts over.
  useEffect(() => {
    const mine = held.current;
    return () => {
      for (const url of mine.values()) if (url) releaseImageBlobUrl(url);
      held.current = new Map();
      setSources(new Map());
    };
  }, [accessKey]);
  useEffect(() => {
    if (!access) return;
    const wanted = new Set(key ? key.split('\n') : []);
    const mine = held.current;
    let dropped = false;
    for (const [id, url] of mine) {
      if (wanted.has(id)) continue;
      if (url) releaseImageBlobUrl(url);
      mine.delete(id);
      dropped = true;
    }
    if (dropped) setSources(new Map([...mine].filter((e): e is [string, string] => !!e[1])));
    for (const id of wanted) {
      if (mine.has(id)) continue;
      mine.set(id, null);
      apiFetchImageBlobUrl(access.ownerId, id, {
        documentId: access.documentId,
        shareCode: access.shareCode,
      })
        .then((url) => {
          if (!url) {
            console.warn('[page] picture unavailable', { imageId: id });
            return;
          }
          // Dropped (or the access changed) while it was on its way.
          if (held.current !== mine || !mine.has(id)) return releaseImageBlobUrl(url);
          mine.set(id, url);
          setSources((prev) => new Map(prev).set(id, url));
        })
        .catch(() => console.warn('[page] picture failed', { imageId: id }));
    }
    // oxlint-disable-next-line react/exhaustive-deps -- the access is read through its key: a fresh object with the same values refetches nothing
  }, [key, accessKey]);
  return useMemo(() => (id: string) => sources.get(id), [sources]);
}
