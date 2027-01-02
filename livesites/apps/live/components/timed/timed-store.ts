// What the timed changes have open in the editor (docs/specs/040-publishing/timed-changes.md): a window with the page
// in it, a showing notice's card, or the question asked before a publish. One small store, so the Publish panel, the
// canvas, the Automations screen and the command menu open the same one; the windows load as they open.
import { useSyncExternalStore } from 'react';
import type { TimedForm } from '@livesites/design/automations';
import { track } from '@/lib/telemetry';

export type TimedOpen =
  /** Closed for the Holidays, and a part changed between two dates: one window. `rule`: the one it changes. */
  | {
      kind: 'form';
      form: 'holidays' | 'part';
      rule?: string;
      start?: Partial<TimedForm>;
      /** The ready-made rule it opens as, which names the window and the rule. */
      name?: string;
      /** The words its opening hours become, where the site has some to start on. */
      hours?: string;
    }
  /** A showing change's card, from its notice on the page. */
  | { kind: 'card'; rule: string };
export type Picked = {
  section: string;
  node: string;
  name: string;
  field: 'text' | 'link' | 'picture';
};

let open: TimedOpen | null = null;
const listeners = new Set<() => void>();
const set = (next: TimedOpen | null) => {
  open = next;
  for (const l of listeners) l();
};

export const closeTimed = (): void => set(null);
export function openTimed(next: TimedOpen): void {
  if (next.kind === 'form')
    track('UI', 'Opened', next.form === 'holidays' ? 'ClosedForHolidays' : 'ChangePart');
  set(next);
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useTimedOpen = (): TimedOpen | null =>
  useSyncExternalStore(
    subscribe,
    () => open,
    () => null,
  );
