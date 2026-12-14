// The front door tour's events (liveworkspace/docs/specs/006-media/tours.md "Telemetry"), kept off the home page's
// first load: the sender (lib/explorer/telemetry.ts, where the events are written out) loads on the first one, which
// is a press to watch.
const sender = () => import('./explorer/telemetry').then((m) => m.INTRO_TELEMETRY);

export const INTRO_TELEMETRY_LAZY = {
  opened: (from: 'card' | 'chapter') => void sender().then((t) => t.opened(from)),
  played: () => void sender().then((t) => t.played()),
  chapter: () => void sender().then((t) => t.chapter()),
  ended: () => void sender().then((t) => t.ended()),
  closed: () => void sender().then((t) => t.closed()),
  refused: () => void sender().then((t) => t.refused()),
};
