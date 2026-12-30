'use client';

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useEditorContext } from '@/app/document/[id]/EditorContext';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { useStartPanelOpen } from '@liveworkspace/workbench/components/start/start-panel-open';
import { TOPIC_ICONS } from './topic-icons';
import { TOUR_OFFER_RANK, useOfferTour } from '@liveworkspace/workbench/components/tour/tour-offer';
import {
  learnKey,
  openLearn,
  useLearnLessons,
} from '@liveworkspace/workbench/components/tour/learn-store';
import {
  recordLearnProgress,
  watchedProgress,
} from '@liveworkspace/workbench/components/tour/learn-progress';
import { CURRICULUM, topicCard } from '@/lib/replay/curriculum';
import type { ReplayMode } from '@/lib/replay/topic';
import { WATCH_RELAUNCH_EVENT } from '@/lib/watch-relaunch';
import { markTopicTaken, topicsOwed, topicTaken } from '@/lib/watch-topics';
import { setActiveTour, useActiveTour } from '@liveworkspace/workbench/lib/tour-active';
import { rebaseUserPreferences } from '@/lib/user-preferences';
import { track } from '@/lib/telemetry';
import type { ReplayEnd } from './WatchItBuiltPlayer';

// The player (its clock, the replays and their chrome) loads on a pick, so the editor's first load carries only the
// offer and the topic list (docs/specs/007-editor/blueprints/watch-it-built.md "Performance").
const WatchItBuiltPlayer = dynamic(
  () => import('./WatchItBuiltPlayer').then((m) => m.WatchItBuiltPlayer),
  { ssr: false },
);

const MODES: Record<ReplayMode, string> = {
  diagram: 'Diagram',
  draw: 'Draw',
  workshop: 'Workshop',
};
const isReplayMode = (mode: string): mode is ReplayMode => mode in MODES;
const REPLAY_MODES = Object.keys(MODES) as ReplayMode[];

/** Watch It Built's lessons in Learn, keyed under this source. */
export const WATCH_LEARN_SOURCE = 'watch';

// Nothing playing, or a topic playing.
type Run = null | { mode: ReplayMode; topic: string };

// Watch It Built (docs/specs/007-editor/watch-it-built.md): the replays of Diagram, Draw and Workshop. Offers itself on
// the footer's Learn button while the open mode has a topic not yet taken, and publishes every mode's topics to Learn
// (the open mode's to play, the others saying where they play); a pick marks that topic taken and plays it, and its end
// (Your Turn, More Topics) opens Learn again.
export function WatchItBuiltHost() {
  const ctx = useEditorContext();
  const [run, setRun] = useState<Run>(null);

  // One tour at a time (editor-tour.md "Where it appears").
  const shown = useActiveTour();
  const otherTour = shown !== null && shown !== 'welcome';
  const on = run !== null;
  useEffect(() => {
    setActiveTour('welcome', on);
  }, [on]);
  useEffect(() => () => setActiveTour('welcome', false), []);

  const mode = isReplayMode(ctx.editorMode.mode) ? ctx.editorMode.mode : null;
  const startPanelOpen = useStartPanelOpen();
  const ready =
    mode !== null &&
    ctx.hydrated &&
    !ctx.anyWelcomeOpen &&
    !startPanelOpen &&
    !ctx.isReadOnly &&
    !ctx.embedMode &&
    ctx.activeTab.locked !== true;
  const owed = mode ? topicsOwed(ctx.userPreferences, mode).length : 0;

  // The Learn button opens Learn (counted here); nothing while a replay or another tour runs.
  const open = () => {
    if (!mode || run || otherTour) return;
    track('UI', 'Opened', 'WatchStart');
    openLearn();
  };

  const pick = (id: string) => {
    const card = topicCard(id);
    if (!card || !mode || card.mode !== mode || run || otherTour) return;
    track('UI', 'Started', 'Tour');
    track('UI', 'View', `WatchTopic${card.telemetry}`);
    // Taken as it starts, onto the freshest preferences (the whole blob is written), so a reload mid-replay keeps it.
    if (!topicTaken(ctx.userPreferences, id)) {
      const prefs = ctx.userPreferences ?? {};
      const next = rebaseUserPreferences(ctx.userPreferences, markTopicTaken(prefs, id));
      ctx.setUserPreferences(next);
      ctx.writeUserPreferences(next, ctx.selfParticipant?.id ?? null);
    }
    setRun({ mode, topic: id });
  };

  const runRef = useLatest(run);
  const ended = useCallback(
    // A skip remembers how far it got (Learn shows it in progress); finishing it (Your Turn, or Done on its last
    // chapter) or More Topics clears that and goes back to Learn (owner, 2026-11-17).
    (how: ReplayEnd, watchedMs: number) => {
      const r = runRef.current;
      if (r) {
        const card = topicCard(r.topic);
        const key = learnKey(WATCH_LEARN_SOURCE, r.topic);
        if (how === 'skipped' && card)
          recordLearnProgress(key, watchedProgress(watchedMs, card.seconds));
        else recordLearnProgress(key, null);
      }
      setRun(null);
      if (how !== 'skipped') openLearn();
    },
    [runRef],
  );

  useOfferTour(
    mode ?? 'diagram',
    ready && mode
      ? {
          name: MODES[mode],
          label: 'Watch It Built',
          description: 'Pick something to learn and watch a cursor show you. Nothing is saved.',
          rank: TOUR_OFFER_RANK.mode,
          start: open,
          onShown: () => track('UI', 'Opened', 'TourOffer'),
          seen: owed === 0,
          // Its topics are Learn's lessons (below).
          ownPanel: true,
        }
      : null,
  );

  // Every mode's topics, in the curriculum's order: the open mode's play here, the others say where they play.
  useLearnLessons(
    WATCH_LEARN_SOURCE,
    ready && mode
      ? REPLAY_MODES.flatMap((m) =>
          CURRICULUM[m].map((t) => ({
            id: t.id,
            title: t.title,
            line: t.line,
            length: `${t.seconds} s`,
            kind: 'watch' as const,
            icon: TOPIC_ICONS[t.id],
            done: topicTaken(ctx.userPreferences, t.id),
            ...(m === mode ? {} : { unavailable: `Plays in a ${MODES[m]} tab` }),
            start: () => pick(t.id),
          })),
        )
      : null,
  );

  // Settings rerun: Learn, when the open tab is in the mode it named.
  const openRef = useLatest(open);
  const readyRef = useLatest(ready);
  const modeRef = useLatest(mode);
  useEffect(() => {
    const onRelaunch = (e: Event) => {
      const want = (e as CustomEvent<ReplayMode>).detail;
      if (readyRef.current && modeRef.current === want) openRef.current();
    };
    window.addEventListener(WATCH_RELAUNCH_EVENT, onRelaunch);
    return () => window.removeEventListener(WATCH_RELAUNCH_EVENT, onRelaunch);
  }, [readyRef, modeRef, openRef]);

  if (!run) return null;
  const card = topicCard(run.topic)!;
  return (
    <WatchItBuiltPlayer
      key={card.id}
      card={card}
      hasMore={CURRICULUM[run.mode].length > 1}
      onEnded={ended}
    />
  );
}
