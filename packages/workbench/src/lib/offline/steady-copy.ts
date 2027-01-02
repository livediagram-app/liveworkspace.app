// A cloud item copied down whole before its server copy is deleted (each product's docs/specs/006-*/offline-mode.md
// "Take offline"). The copy takes seconds (every tab, every picture) and the item stays editable meanwhile on another
// device, so a change that landed on the server after its part was read would go with the server copy. So the item's save
// time is read again once the copy is made, and a copy that went stale is made again. This browser's own saves wait for
// the move (./item-moves).

const COPY_ATTEMPTS = 3;

/** Makes the copy until nothing changed while it was made; `refuse`'s error once it has gone stale three times. */
export async function steadyCopy<T extends { savedAt: number | undefined }>(opts: {
  // The copy, with the save time the item had as it began.
  copy: () => Promise<T>;
  // The save time it has now.
  savedAtNow: () => Promise<number | undefined>;
  refuse: () => Error;
}): Promise<T> {
  for (let attempt = 1; attempt <= COPY_ATTEMPTS; attempt++) {
    const made = await opts.copy();
    const now = await opts.savedAtNow();
    if (now === made.savedAt) return made;
    console.warn(`[offline] changed-during-copy attempt=${attempt}`);
  }
  throw opts.refuse();
}
