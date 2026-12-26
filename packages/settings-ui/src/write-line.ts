// One write to a key at a time (liveworkspace/docs/specs/010-site/site.md "Settings", "Saving"): two requests on their
// way together can land in either order, and an older one landing last is what stays stored. So a write waits for the
// answer to the one before it on its key, and only the newest waits: one overtaken while waiting is never sent. A page
// being left has no answer to wait for, so what waits is sent at once, to outlive the page.

/** `send` when it is this write's turn, `leaving` when the page goes first, `overtaken` when a newer write took its
 *  place. */
type Turn = 'send' | 'leaving' | 'overtaken';

export interface WriteLine {
  /** Whether a write on the key is on its way. */
  busy: (key: string) => boolean;
  /** When the write may go: at once with the key free, else a promise. `sent` must follow unless it was overtaken. */
  turn: (key: string) => Turn | Promise<Turn>;
  /** The write's answer is in: the one waiting goes. */
  sent: (key: string) => void;
}

export function createWriteLine(): WriteLine {
  const onTheWay = new Set<string>();
  const waiting = new Map<string, (turn: Turn) => void>();

  const leave = () => {
    const all = [...waiting.values()];
    waiting.clear();
    for (const go of all) go('leaving');
  };
  // Listening only while something waits, so a panel closed for good leaves nothing behind.
  const listen = () => {
    if (typeof window === 'undefined') return;
    if (waiting.size > 0) window.addEventListener('pagehide', leave);
    else window.removeEventListener('pagehide', leave);
  };

  return {
    busy: (key) => onTheWay.has(key),
    turn: (key) => {
      if (!onTheWay.has(key)) {
        onTheWay.add(key);
        return 'send';
      }
      waiting.get(key)?.('overtaken');
      return new Promise((resolve) => {
        waiting.set(key, resolve);
        listen();
      });
    },
    sent: (key) => {
      const next = waiting.get(key);
      if (!next) {
        onTheWay.delete(key);
        return;
      }
      // The key stays busy as it is handed on.
      waiting.delete(key);
      listen();
      next('send');
    },
  };
}
