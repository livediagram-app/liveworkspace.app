import type { MetricStack } from './metric-series';
import { chart } from './catalogue-helpers';

// The landing page's tour, the app's intro video (liveworkspace/docs/specs/006-media/tours.md "Telemetry"): pressed to
// watch, started, chapters jumped to, watched to the end, shut early, and failed to play. The same events in every
// app (its `Intro` category), so one stack serves every app's Pages tab.
export const INTRO_OPENED = chart(
  'Intro',
  'Opened',
  'Intro Video Opened',
  'Somebody pressed to watch the intro video, from its card in the landing hero or (on liveworkspace.app) a chapter.',
);
export const INTRO_PLAYED = chart(
  'Intro',
  'Played',
  'Intro Video Started',
  'The video began playing after it was opened: the opens it reached, less any that could not load.',
);
export const INTRO_CHAPTERS = chart(
  'Intro',
  'Selected',
  'Intro Chapters Jumped To',
  'A chapter pressed in the player, to skip to the part somebody wanted.',
  { types: ['Chapter'] },
);
export const INTRO_ENDED = chart(
  'Intro',
  'Ended',
  'Intro Video Watched to the End',
  'The video played through to its last frame.',
);
export const INTRO_CLOSED = chart(
  'Intro',
  'Closed',
  'Intro Video Closed Early',
  'The player was shut after the video started and before it ended: the drop-off beside Watched to the End.',
);
export const INTRO_REFUSED = chart(
  'Intro',
  'Refused',
  'Intro Video Failed to Play',
  'The video could not play (offline, or the file missing from the media bucket).',
);

export const INTRO_VIDEO: MetricStack = {
  stack: true,
  title: 'Intro Video',
  blurb:
    'The tour on the landing page: opened, started, chapters jumped to, watched to the end, closed early, and failed to play.',
  members: [INTRO_OPENED, INTRO_PLAYED, INTRO_CHAPTERS, INTRO_ENDED, INTRO_CLOSED, INTRO_REFUSED],
  headline: INTRO_OPENED,
};
