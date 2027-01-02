'use client';

// The file the Explorer's address names (one-explorer.md "A file's own address"). Opened from a list, its address is an
// entry of its own over the list's, so Back closes it; the next and previous replace it; and the view behind stays where it
// was. Opened directly, the file is read once and the Explorer behind shows its folder. The address moves without the
// router, so nothing behind the file is drawn again.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  explorerPath,
  viewOfItem,
  type ExplorerView,
  type ItemViewer,
} from '@liveworkspace/explorer';
import type { FileAddress } from '@liveworkspace/explorer/files';
import { filePagePath } from '@liveworkspace/files';
import { FILE_KIND, type IndexClient, type Item } from '@liveworkspace/index-client';
import { fileIdOf } from '@/lib/explorer/file-address';
import { keepFrom } from '@/lib/explorer/host';
import type { AppName } from '@liveworkspace/sites';

type Found = { id: string; item: Item | null; view: ExplorerView };
// Behind a file nobody can open: nothing is drawn of it.
const HOME: ExplorerView = { kind: 'home' };

export function useFileAddress({
  pathname,
  view,
  viewer,
  client,
  kept,
}: {
  pathname: string;
  /** The view the address names; its last one is kept behind an open file. */
  view: ExplorerView;
  /** Who is here, once known. */
  viewer: ItemViewer | null;
  client: Pick<IndexClient, 'getItem'>;
  kept: AppName | null;
}): {
  address: FileAddress;
  /** The view to draw: the address's, or the one behind the open file. */
  view: ExplorerView;
  /** Reading the file an address was opened at. */
  pending: boolean;
  missing: boolean;
} {
  const openId = fileIdOf(pathname);
  const [behind, setBehind] = useState<ExplorerView | null>(null);
  if (openId === null && behind !== view) setBehind(view);

  const [found, setFound] = useState<Found | null>(null);
  const direct = openId !== null && behind === null;
  const latest = useRef({ client, viewer });
  useEffect(() => {
    latest.current = { client, viewer };
  });
  const viewerId = viewer?.id ?? null;
  // Read once: the file it was opened at. The next one comes from the list behind.
  const ask = direct && found === null && viewerId !== null ? openId : null;
  useEffect(() => {
    if (!ask) return;
    let live = true;
    const { client: c, viewer: v } = latest.current;
    void c
      .getItem(ask)
      .then(({ item }) =>
        item.kind === FILE_KIND && item.trashedAt === null
          ? { id: ask, item, view: viewOfItem(item, v!) }
          : null,
      )
      .catch(() => null)
      .then((answer) => {
        if (live) setFound(answer ?? { id: ask, item: null, view: HOME });
      });
    return () => {
      live = false;
    };
  }, [ask]);

  const shown = behind ?? found?.view ?? HOME;
  // Whether the open file is an entry over the list's: Back then leads to the list.
  const pushed = useRef(false);
  useEffect(() => {
    if (openId === null) pushed.current = false;
  }, [openId]);
  const back = keepFrom(explorerPath(shown), kept);
  const open = useCallback((id: string) => {
    pushed.current = true;
    window.history.pushState(null, '', filePagePath(id));
  }, []);
  const move = useCallback(
    (id: string) => window.history.replaceState(null, '', filePagePath(id)),
    [],
  );
  const close = useCallback(() => {
    if (pushed.current) window.history.back();
    else window.history.replaceState(null, '', back);
  }, [back]);
  const item = found?.item ?? null;
  const address = useMemo<FileAddress>(
    () => ({ openId, item, open, move, close }),
    [openId, item, open, move, close],
  );
  return {
    address,
    view: openId === null ? view : shown,
    pending: direct && found === null,
    missing: direct && found !== null && found.item === null,
  };
}
