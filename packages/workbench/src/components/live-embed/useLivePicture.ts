// The picture an embed shows its reader (liveworkspace/docs/specs/004-index/live-embeds.md "The snapshot picture"): the
// embedded file's own, asked as the reader once the embed is near the screen, and again only as live-poster.ts allows.
// Until it lands, or when this reader has none, the embed shows the coarse one its host keeps.
import { useEffect, useMemo, useState, useSyncExternalStore, type RefObject } from 'react';
import { appearanceNow, heldLivePicture, livePictureOf } from './live-poster';

/** How far off screen an embed already asks, so its picture is there as it scrolls in. */
const NEAR_PX = 200;

const NEVER_CHANGES = () => () => {};
const hasNoObserver = () => typeof IntersectionObserver === 'undefined';

function useNearScreen(ref: RefObject<Element | null>): boolean {
  // A browser with no observer to tell asks at once; a server's render asks nothing.
  const untold = useSyncExternalStore(NEVER_CHANGES, hasNoObserver, () => false);
  const [seen, setSeen] = useState(false);
  const near = seen || untold;
  useEffect(() => {
    const node = ref.current;
    if (!node || near) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setSeen(true);
      },
      { rootMargin: `${NEAR_PX}px` },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, near]);
  return near;
}

/** The file's picture for this reader, or undefined. `itemId` null asks nothing and shows none. */
export function useLivePicture(
  ref: RefObject<Element | null>,
  itemId: string | null,
): string | undefined {
  const near = useNearScreen(ref);
  const [got, setGot] = useState<{ itemId: string; picture: string } | null>(null);
  useEffect(() => {
    if (!itemId || !near) return;
    let current = true;
    void livePictureOf(itemId, appearanceNow()).then((read) => {
      if (current && read) setGot({ itemId, picture: read.picture });
    });
    return () => {
      current = false;
    };
  }, [itemId, near]);
  if (!itemId) return undefined;
  // Held already (another embed of the file, or this one drawn before): there from the first paint after mounting.
  return got?.itemId === itemId
    ? got.picture
    : near
      ? heldLivePicture(itemId, appearanceNow())
      : undefined;
}

/** The pictures of the files with these ids as this reader may see them, by id, for an export laid out as one picture
 *  (a Dashboard's), and whether every one has answered. */
export function useLivePictures(itemIds: readonly string[]): {
  pictures: ReadonlyMap<string, string>;
  ready: boolean;
} {
  const key = itemIds.join(',');
  const [got, setGot] = useState<{ key: string; pictures: ReadonlyMap<string, string> } | null>(
    null,
  );
  useEffect(() => {
    if (!key) return;
    let current = true;
    const ids = key.split(',');
    void Promise.all(ids.map((id) => livePictureOf(id, appearanceNow()))).then((reads) => {
      if (!current) return;
      const pictures = new Map<string, string>();
      reads.forEach((read, i) => read && pictures.set(ids[i]!, read.picture));
      setGot({ key, pictures });
    });
    return () => {
      current = false;
    };
  }, [key]);
  return useMemo(
    () => ({ pictures: got?.pictures ?? NONE, ready: !key || got?.key === key }),
    [got, key],
  );
}

const NONE: ReadonlyMap<string, string> = new Map();
