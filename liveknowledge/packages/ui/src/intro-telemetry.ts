import { siteTrack } from '@liveknowledge/telemetry-client';

// The landing page's tour, reported in liveknowledge's name (liveworkspace/docs/specs/006-media/tours.md "Telemetry"): the
// shared player says when, this says what, with the events written out so the dashboard finds them. The marketing
// site hands it to the player (components/IntroTelemetry.tsx).
export const INTRO_TELEMETRY = {
  opened: (from: 'card' | 'chapter') =>
    siteTrack('Intro', 'Opened', from === 'chapter' ? 'Chapter' : 'Card'),
  played: () => siteTrack('Intro', 'Played'),
  chapter: () => siteTrack('Intro', 'Selected', 'Chapter'),
  ended: () => siteTrack('Intro', 'Ended'),
  closed: () => siteTrack('Intro', 'Closed'),
  refused: () => siteTrack('Intro', 'Refused'),
};
