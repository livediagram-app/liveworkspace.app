import { HINT_WARMUP_MS, PREVIEW_WARMUP_MS, type HintKind } from './hint-constants';

// Page-wide hint state: the one open hint (spec: one at a time) and the
// warm-up clocks: one for the words (tooltips and hover cards), one for previews. Module state, because hints are independent React
// trees with no common provider.

// A hint identifies itself with a token that lives as long as it does, so
// its close callback may change identity between renders.
export type HintToken = object;

type Holder = { token: HintToken; close: () => void; kind: HintKind };

let holder: Holder | null = null;
// Which clock a kind runs on: tooltips and hover cards look and wait alike, so a row that mixes them warms as one.
type Clock = 'words' | 'preview';
const WARMUP_CLOCK: Record<HintKind, Clock> = {
  tooltip: 'words',
  'hover-card': 'words',
  preview: 'preview',
};
const WARMUP_MS: Record<Clock, number> = { words: HINT_WARMUP_MS, preview: PREVIEW_WARMUP_MS };
const closedAt = new Map<Clock, number>();

// Take the open slot, closing whichever hint held it.
export function claimHint(token: HintToken, close: () => void, kind: HintKind): void {
  const previous = holder;
  holder = { token, close, kind };
  if (previous && previous.token !== token) previous.close();
}

// Give the slot back, starting the kind's warm-up window.
export function releaseHint(token: HintToken, kind: HintKind, now: number): void {
  const clock = WARMUP_CLOCK[kind];
  closedAt.set(clock, Math.max(closedAt.get(clock) ?? Number.NEGATIVE_INFINITY, now));
  if (holder?.token === token) holder = null;
}

// Close whichever hint is open: something opened over its trigger that says more (a long press that opened a menu
// naming the control, where the hint's own long press fired with it).
export function closeOpenHint(): void {
  const open = holder;
  holder = null;
  open?.close();
}

// A hint may skip its delay while another on its clock is open or has just
// closed: scanning a row of controls reads each one at once, and moving down a
// table shows each row's preview at once.
export function isHintWarm(kind: HintKind, now: number): boolean {
  const clock = WARMUP_CLOCK[kind];
  if (holder && WARMUP_CLOCK[holder.kind] === clock) return true;
  return now - (closedAt.get(clock) ?? Number.NEGATIVE_INFINITY) < WARMUP_MS[clock];
}

export function resetHintRegistry(): void {
  holder = null;
  closedAt.clear();
}
