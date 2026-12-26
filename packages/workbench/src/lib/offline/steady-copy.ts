// A cloud item copied down whole before its server copy is deleted (each product's docs/specs/006-*/offline-mode.md
// "Take offline"). The copy takes seconds (every tab, every picture) and the item stays editable meanwhile, here, in
// another tab or on another device, so a change that landed on the server after its part was read would go with the
// server copy. So the item's save time is read again once the copy is made, and a copy that went stale is made again.

const COPY_ATTEMPTS = 3;
const SAVING_WAIT_MS = 500;

/** Makes the copy until nothing changed while it was made; `refuse`'s error once it has gone stale three times. */
export async function steadyCopy<T extends { savedAt: number | undefined }>(opts: {
  // The copy, with the save time the item had as it began.
  copy: () => Promise<T>;
  // The save time it has now.
  savedAtNow: () => Promise<number | undefined>;
  // Whether this browser still has a change of it on the way.
  saving: () => boolean;
  refuse: () => Error;
  wait?: (ms: number) => Promise<void>;
}): Promise<T> {
  const wait = opts.wait ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  for (let attempt = 1; attempt <= COPY_ATTEMPTS; attempt++) {
    if (opts.saving()) await wait(SAVING_WAIT_MS);
    const made = await opts.copy();
    const now = await opts.savedAtNow();
    if (now === made.savedAt && !opts.saving()) return made;
    console.warn(`[offline] changed-during-copy attempt=${attempt}`);
  }
  throw opts.refuse();
}
