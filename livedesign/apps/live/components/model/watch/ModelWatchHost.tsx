'use client';

// 3D Watch It Built (docs/specs/032-model/model-pages.md "Watch It Built"): on a model page an Editor can change,
// offered on the footer's Learn button until every topic is taken (then Settings › Tours › 3D Model Tour offers
// it again), its topics published to Learn. A pick there marks it taken and plays it (ModelWatchPlayer); its end or
// More Topics opens Learn again.
import { useCallback, useState } from 'react';
import dynamic from 'next/dynamic';
import { openLearn, useLearnLessons } from '@liveworkspace/workbench/components/tour/learn-store';
import { TOUR_OFFER_RANK, useOfferTour } from '@liveworkspace/workbench/components/tour/tour-offer';
import {
  useLocalStorageValue,
  writeLocalStorageValue,
} from '@liveworkspace/workbench/hooks/ui/useLocalStorageValue';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { track } from '@/lib/telemetry';
import { useEditorContext } from '@/app/design/[id]/EditorContext';
import { markPagesKindSeen, pagesKindSeen } from '@/lib/pages-tour';
import { rebaseUserPreferences } from '@/lib/user-preferences';
import { ModelGlyphs } from '../model-icons';
import { MODEL_TOPICS } from './topics';
import type { ReplayEnd } from './ModelWatchPlayer';

// The player and its replays load on a pick.
const ModelWatchPlayer = dynamic(
  () => import('./ModelWatchPlayer').then((m) => m.ModelWatchPlayer),
  {
    ssr: false,
  },
);

/** Topics taken in this browser, by id. */
export const MODEL_WATCH_KEY = 'livedesign:model-watch-taken';

const ICONS: Record<string, () => React.ReactNode> = {
  'model-basics': () => ModelGlyphs.cube(),
  'model-keyring': ModelGlyphs.text,
  'model-icons': ModelGlyphs.icon,
};

export function takenTopics(stored: string | null): Set<string> {
  try {
    const list: unknown = JSON.parse(stored ?? '[]');
    return new Set(Array.isArray(list) ? list.filter((x) => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

type Run = null | { topic: string };

export function ModelWatchHost({ view }: { view: ModelEditorView }) {
  const [run, setRun] = useState<Run>(null);
  const taken = takenTopics(useLocalStorageValue(MODEL_WATCH_KEY));
  const ctx = useEditorContext();
  const ready =
    !!view.focusId &&
    view.canEdit &&
    !view.locked &&
    ctx.hydrated &&
    !ctx.anyWelcomeOpen &&
    !ctx.isReadOnly &&
    !ctx.embedMode;
  // Offered until every topic is taken; Settings › Tours › 3D Model Tour offers it again (the synced record).
  const seen = pagesKindSeen(ctx.userPreferences, 'model');
  const open = () => {
    if (!ready || run) return;
    track('UI', 'Opened', 'WatchStart');
    openLearn();
  };
  useOfferTour(
    'model-watch',
    ready
      ? {
          name: '3D Model',
          label: 'Watch It Built',
          description: 'Pick something to learn and watch a cursor show you. Nothing is saved.',
          rank: TOUR_OFFER_RANK.mode,
          start: open,
          seen,
          // Its topics are Learn's lessons (below).
          ownPanel: true,
        }
      : null,
  );
  const pick = (id: string) => {
    if (!ready || run) return;
    track('UI', 'Started', 'ModelWatchTopic');
    const now = new Set([...taken, id]);
    if (!taken.has(id)) writeLocalStorageValue(MODEL_WATCH_KEY, JSON.stringify([...now]));
    // The last topic taken: the synced record, so the button leaves on every device.
    if (!seen && MODEL_TOPICS.every((t) => now.has(t.id))) {
      const next = rebaseUserPreferences(
        ctx.userPreferences,
        markPagesKindSeen(ctx.userPreferences ?? {}, 'model'),
      );
      ctx.setUserPreferences(next);
      ctx.writeUserPreferences(next, ctx.selfParticipant?.id ?? null);
    }
    setRun({ topic: id });
  };
  useLearnLessons(
    'model-watch',
    ready
      ? MODEL_TOPICS.map((t) => ({
          id: t.id,
          title: t.title,
          line: t.line,
          length: `${t.seconds} s`,
          kind: 'watch' as const,
          icon: ICONS[t.id]?.(),
          done: taken.has(t.id),
          start: () => pick(t.id),
        }))
      : null,
  );
  // Leaving the model page ends a replay as the player does; a finish or More Topics goes back to Learn.
  if (run && !ready) setRun(null);
  const ended = useCallback((how: ReplayEnd) => {
    setRun(null);
    if (how !== 'skipped') openLearn();
  }, []);
  if (!run) return null;
  const topic = MODEL_TOPICS.find((t) => t.id === run.topic)!;
  return (
    <ModelWatchPlayer
      key={topic.id}
      topic={topic}
      view={view}
      hasMore={MODEL_TOPICS.length > 1}
      onEnded={ended}
    />
  );
}
