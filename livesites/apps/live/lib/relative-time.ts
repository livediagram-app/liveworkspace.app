// Relative-time wording and its clock, as this editor's surfaces read them.
//
// The ladders live in @livesites/ui, so the landing page's Welcome back tiles
// (docs/specs/019-marketing/returning-visitor.md) read exactly as the app's rows do: formatRelativeTime is the verbose
// one ("2 mins ago"), reached through relativeSince by every list row, and formatRelativeTimeCompact the shortest
// ("2m ago"), for comment threads.
export { formatRelativeTime, formatRelativeTimeCompact, relativeSince } from '@livesites/ui';

// The clock relative-time strings read (one shared 30 s tick, so every row on a page agrees): one copy for every
// editor, in @liveworkspace/workbench, which the shared surfaces read too.
export { RELATIVE_TICK_MS, useRelativeNow } from '@liveworkspace/workbench/lib/relative-now';
