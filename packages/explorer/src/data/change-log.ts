// Optimistic changes over what the index last said (pins, default folders): each shows at once and is kept, in order,
// until it and every one before it is answered, so a refusal takes back its own change alone. Plain TypeScript, no
// React.

export type ChangeLog<T> = {
  /** What shows: the changes still kept, over what the index last said. */
  current: () => T;
  /** What the index last said, before the changes still kept. */
  base: () => T;
  /** Whether a change is still kept. */
  busy: () => boolean;
  /** What the index says now, the changes still kept laid over it. */
  rebase: (next: T) => void;
  /** Lays `apply` over what shows; answers how it went (taken or refused). `apply` runs again on every change, so it
   *  must hold for any state it is given. */
  push: (apply: (now: T) => T) => (taken: boolean) => void;
};

/** `show` hears what shows after every change. */
export function createChangeLog<T>(initial: T, show: (now: T) => void): ChangeLog<T> {
  let base = initial;
  let shown = initial;
  let changes: { apply: (now: T) => T; taken: boolean }[] = [];
  const draw = () => {
    shown = changes.reduce((now, change) => change.apply(now), base);
    show(shown);
  };
  return {
    current: () => shown,
    base: () => base,
    busy: () => changes.length > 0,
    rebase: (next) => {
      base = next;
      draw();
    },
    push: (apply) => {
      const mine = { apply, taken: false };
      changes.push(mine);
      draw();
      return (taken) => {
        if (taken) mine.taken = true;
        else changes = changes.filter((c) => c !== mine);
        while (changes[0]?.taken) base = changes.shift()!.apply(base);
        draw();
      };
    },
  };
}
