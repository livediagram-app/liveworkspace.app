'use client';

import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { lucidePlay } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveworkspace/ui';
import { useLearnProgress } from './learn-progress';
import {
  closeLearn,
  learnKey,
  useLearnLessonsPublished,
  useLearnLoading,
  useLearnHostClaim,
  useLearnOpen,
  type LearnEntry,
} from './learn-store';
import { useTourOffers, type TourOffer } from './tour-offer';

// The modal and its cards load the first time Learn opens (or the button is pointed at, `preloadLearn`), so the
// footer every editor draws carries only the button and this host up front.
let modal: Promise<typeof import('./LearnModal')> | null = null;
/** Starts loading Learn's modal, once; the button calls it on hover and focus so a press opens it at once. */
export function preloadLearn() {
  modal ??= import('./LearnModal');
  return modal;
}
const LearnModal = lazy(() => preloadLearn().then((m) => ({ default: m.LearnModal })));

// Learn's host (liveworkspace/docs/specs/011-workbench/learn.md): while Learn is open, the modal over every lesson on
// this page. The lessons are each source's (a host with a curriculum of its own: Watch It Built, the Plan tracks, the
// knowledgebase tours), then every tour on offer that publishes none (an element's tour, the Pages tour), a taken one
// shown done. How far a lesson left part-way got is joined in from this browser's record. A pick closes Learn and
// starts the lesson. Mounted by the footer's Learn button, so every app has it.

const TourGlyph = lucideGlyph(lucidePlay, 18);

export type LearnCopy = {
  /** The line under Learn ("From your first shape to running a workshop."). */
  subtitle?: string;
  /** The footer's note; null for none. */
  note?: string | null;
};

/** A tour on offer as a lesson: its words, what it shows, its glyph; done once taken. */
export function offerLesson(o: TourOffer): LearnEntry {
  return {
    key: learnKey('offer', o.id),
    source: 'offer',
    id: o.id,
    title: o.label ?? `${o.name} Tour`,
    line: o.description ?? 'A short guided tour, step by step.',
    icon: o.icon ?? <TourGlyph />,
    kind: 'tour',
    done: o.taken === true,
    ...(o.length ? { measureLength: o.length } : {}),
    start: o.start,
  };
}

export function LearnHost({ copy }: { copy?: LearnCopy }) {
  const open = useLearnOpen();
  const mine = useLearnHostClaim();
  return open && mine ? <OpenLearn copy={copy} /> : null;
}

function OpenLearn({ copy }: { copy: LearnCopy | undefined }) {
  const published = useLearnLessonsPublished();
  const loading = useLearnLoading();
  const offers = useTourOffers();
  const progress = useLearnProgress();
  const lessons = useMemo(() => {
    const own = published.map((l) => {
      const p = progress[l.key];
      return p && !l.progress ? { ...l, progress: p } : l;
    });
    return [...own, ...offers.filter((o) => !o.ownPanel).map(offerLesson)];
  }, [published, offers, progress]);

  // Each length that has to be worked out, asked once as Learn opens (some load their steps to count them).
  const [lengths, setLengths] = useState<Record<string, string>>({});
  const measured = lessons
    .filter((l) => !l.length && l.measureLength)
    .map((l) => l.key)
    .join('|');
  useEffect(() => {
    let live = true;
    for (const l of lessons) {
      if (l.length || !l.measureLength) continue;
      void Promise.resolve(l.measureLength()).then((len) => {
        if (live && len) setLengths((had) => (had[l.key] === len ? had : { ...had, [l.key]: len }));
      });
    }
    return () => {
      live = false;
    };
    // oxlint-disable-next-line react/exhaustive-deps -- once per set of lessons to measure, not per republish
  }, [measured]);

  const start = (key: string) => {
    const lesson = lessons.find((l) => l.key === key);
    if (!lesson || lesson.unavailable) return;
    closeLearn();
    lesson.start();
  };

  return (
    <Suspense fallback={null}>
      <LearnModal
        lessons={lessons}
        loading={loading}
        lengths={lengths}
        {...(copy?.subtitle ? { subtitle: copy.subtitle } : {})}
        {...(copy?.note !== undefined ? { note: copy.note } : {})}
        onStart={start}
        onClose={closeLearn}
      />
    </Suspense>
  );
}
