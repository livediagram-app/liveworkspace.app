'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { lucideGlyph } from '@liveworkspace/ui';
import { useAiEnabled } from '@liveworkspace/settings-ui/ai-enabled';
import {
  lucideFilePlus,
  lucideListTree,
  lucidePlug,
  lucideShieldCheck,
  lucideSparkles,
  lucideUsers,
} from '@liveworkspace/icons/lucide';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { setActiveTour, useActiveTour } from '@liveworkspace/workbench/lib/tour-active';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { stepTelemetryType } from '@liveworkspace/workbench/components/tour/tour-step';
import { isOnScreen } from '@liveworkspace/workbench/components/tour/tour-dom';
import {
  useTourEngine,
  type TourOutcome,
} from '@liveworkspace/workbench/components/tour/useTourEngine';
import {
  TOUR_OFFER_RANK,
  useOfferTour,
  stepsLength,
} from '@liveworkspace/workbench/components/tour/tour-offer';
import {
  learnKey,
  openLearn,
  useLearnLessons,
} from '@liveworkspace/workbench/components/tour/learn-store';
import {
  recordLearnProgress,
  stepProgress,
} from '@liveworkspace/workbench/components/tour/learn-progress';
import {
  useEditorChrome,
  useEditorChromeStore,
  type EditorContextValue,
} from '@/app/document/[id]/EditorContext';
import { sameSlice } from '@liveworkspace/document-editor/lib/editor-chrome-equal';
import { useKnowledgeViewsOffered } from '@/components/ask/useKnowledgeViewsOffered';
import { useIsOfflineDocument } from '@/hooks/persistence/useIsOfflineDocument';
import { helpArticleHref } from '@/lib/help-articles';
import {
  KNOWLEDGE_TOUR_COPY,
  KNOWLEDGE_TOURS_RELAUNCH_EVENT,
  knowledgeTourLine,
  knowledgeTourTaken,
  markKnowledgeTourTaken,
  judgesOnScreen,
  offeredTours,
  shownPlan,
  type KnowledgeTourId,
  type KnowledgeToursRelaunch,
  type TourWho,
} from '@/lib/knowledge-tours';
import { track } from '@/lib/telemetry';
import { rebaseUserPreferences } from '@/lib/user-preferences';
import { createKnowledgeTourApi, type KnowledgeTourApi } from './knowledge-tour-dom';
import type { KnowledgeTourStep } from './knowledge-tour-steps';
import { TourStage } from './TourStage';

/** The knowledgebase tours' lessons in Learn, keyed under this source. */
export const KNOWLEDGE_LEARN_SOURCE = 'knowledge';

const FirstPageIcon = lucideGlyph(lucideFilePlus, 18);
const OrganiseIcon = lucideGlyph(lucideListTree, 18);
const TrustIcon = lucideGlyph(lucideShieldCheck, 18);
const AskIcon = lucideGlyph(lucideSparkles, 18);
const ConnectIcon = lucideGlyph(lucidePlug, 18);
const ShareIcon = lucideGlyph(lucideUsers, 18);

// Each tour's glyph on its Learn row.
const ICONS: Record<KnowledgeTourId, ReactNode> = {
  'first-page': <FirstPageIcon />,
  organise: <OrganiseIcon />,
  trust: <TrustIcon />,
  ask: <AskIcon />,
  connect: <ConnectIcon />,
  share: <ShareIcon />,
};

// Each tour's own literal events, so the dashboard's emitter scan reads every one (show-me.md "Code").
function trackStarted(id: KnowledgeTourId): void {
  if (id === 'first-page') track('UI', 'Started', 'FirstPageTour');
  else if (id === 'organise') track('UI', 'Started', 'OrganiseTour');
  else if (id === 'trust') track('UI', 'Started', 'TrustTour');
  else if (id === 'ask') track('UI', 'Started', 'AskTour');
  else if (id === 'connect') track('UI', 'Started', 'ConnectTour');
  else track('UI', 'Started', 'WorkTogetherTour');
}

function trackEnded(id: KnowledgeTourId, done: boolean): void {
  if (id === 'first-page')
    track('UI', 'Ended', done ? 'FirstPageTourCompleted' : 'FirstPageTourSkipped');
  else if (id === 'organise')
    track('UI', 'Ended', done ? 'OrganiseTourCompleted' : 'OrganiseTourSkipped');
  else if (id === 'trust') track('UI', 'Ended', done ? 'TrustTourCompleted' : 'TrustTourSkipped');
  else if (id === 'ask') track('UI', 'Ended', done ? 'AskTourCompleted' : 'AskTourSkipped');
  else if (id === 'connect')
    track('UI', 'Ended', done ? 'ConnectTourCompleted' : 'ConnectTourSkipped');
  else track('UI', 'Ended', done ? 'WorkTogetherTourCompleted' : 'WorkTogetherTourSkipped');
}

/** A step view's telemetry `type`: ('trust', 'verify') → 'KnowledgeTourStepTrustVerify'. */
export function knowledgeTourStepType(id: KnowledgeTourId, stepId: string): string {
  return stepTelemetryType('KnowledgeTourStep', `${KNOWLEDGE_TOUR_COPY[id].token}-${stepId}`);
}

// What the tours read of the editor, a slice of its chrome store: no writing, so a typing commit renders nothing here
// (docs/specs/007-editor/blueprints/typing.md). Its handlers read the store when they run.
const toursSlice = (s: EditorContextValue) => ({
  write: s.can.editPages && !s.isStructureReadOnly,
  share: s.can.manageKnowledgebase,
  signedIn: s.accountUserId != null,
  documentId: s.documentId,
  userPreferences: s.userPreferences,
});

// The Learn tours (docs/specs/007-editor/knowledge-tours.md): offered on the footer's Learn button while
// any tour on offer is untaken, listed in Learn as its lessons, the one picked run on the shared engine, and the
// taken record kept. Mounted once with the editor (EditorTours), so leaving mid-tour still tidies up. Nothing starts
// on its own.
export function KnowledgeToursHost() {
  const chrome = useEditorChromeStore();
  const ctx = useEditorChrome(toursSlice, sameSlice);
  const usable = useKnowledgeViewsOffered();
  const online = !useIsOfflineDocument(ctx.documentId);
  const phone = useIsMobileViewport();
  const who = useMemo<TourWho>(
    () => ({ write: ctx.write, share: ctx.share, signedIn: ctx.signedIn, online, phone }),
    [ctx.write, ctx.share, ctx.signedIn, online, phone],
  );
  // No AI (liveworkspace/docs/specs/003-accounts/ai-keys.md "No AI"): the Ask tour walks Ask, so it is not offered.
  const aiEnabled = useAiEnabled();
  const offered = useMemo(
    () => (usable ? offeredTours(who).filter((id) => aiEnabled || id !== 'ask') : []),
    [usable, who, aiEnabled],
  );
  const prefs = ctx.userPreferences;

  const [subject, setSubject] = useState<KnowledgeTourId>('first-page');
  // The tour running, read by the engine's callbacks: the start lands in the same tick as the pick, before a render.
  const subjectRef = useRef<KnowledgeTourId>('first-page');
  const [steps, setSteps] = useState<KnowledgeTourStep[]>([]);
  const stepsRef = useLatest(steps);
  // One api a run: it remembers what the run opened, so tidy puts back exactly that.
  const apiRef = useRef<KnowledgeTourApi>(createKnowledgeTourApi());

  const engine = useTourEngine<KnowledgeTourApi>({
    steps,
    apiRef,
    onStepView: (step) => track('UI', 'View', knowledgeTourStepType(subjectRef.current, step.id)),
    onStart: () => trackStarted(subjectRef.current),
    onFinish: (outcome) => end(outcome),
  });
  const { active } = engine;

  // One tour at a time: published while on screen; nothing starts while another is. The tours hold the shared slot's
  // mode-tour place ('pages'), the one every editor's own tour holds, so no package change is needed for them.
  const shown = useActiveTour();
  const otherTour = shown !== null && shown !== 'pages';
  useEffect(() => {
    setActiveTour('pages', active);
  }, [active]);
  useEffect(() => () => setActiveTour('pages', false), []);

  // Taken onto the freshest preferences, not this render's: the whole blob is written.
  const markTaken = (id: KnowledgeTourId) => {
    const now = chrome.get();
    if (knowledgeTourTaken(now.userPreferences, id)) return;
    const next = rebaseUserPreferences(
      now.userPreferences,
      markKnowledgeTourTaken(now.userPreferences, id),
    );
    now.setUserPreferences(next);
    now.writeUserPreferences(next, now.selfParticipant?.id ?? null);
  };

  const end = (outcome: TourOutcome) => {
    const id = subjectRef.current;
    debugLog('[knowledge-tours] end', { id, outcome });
    // Left part-way: Learn shows how far it got until it is finished.
    const run = engineRef.current;
    recordLearnProgress(
      learnKey(KNOWLEDGE_LEARN_SOURCE, id),
      outcome === 'completed' ? null : stepProgress(run.stepIndex, stepsRef.current.length),
    );
    trackEnded(id, outcome === 'completed');
    apiRef.current.tidy();
  };
  const endRef = useLatest(end);

  const engineRef = useLatest(engine);
  const whoRef = useLatest(who);
  const offeredRef = useLatest(offered);
  const loadingRef = useRef(false);
  const begin = (id: KnowledgeTourId) => {
    if (engineRef.current.active || otherTour || loadingRef.current) return;
    loadingRef.current = true;
    void import('./knowledge-tour-steps')
      .then(({ knowledgeTourSteps }) => {
        const run = createKnowledgeTourApi();
        debugLog('[knowledge-tours] start', { id });
        apiRef.current = run;
        subjectRef.current = id;
        setSubject(id);
        setSteps(knowledgeTourSteps(id, whoRef.current));
        engineRef.current.start();
        // Taken as it starts, so a reload mid-tour does not put it back on the button.
        markTaken(id);
      })
      .catch((error: unknown) => debugLog('[knowledge-tours] load failed', { id, error }))
      .finally(() => {
        loadingRef.current = false;
      });
  };

  const taken = (id: KnowledgeTourId) => knowledgeTourTaken(prefs, id);
  const allTaken = offered.every(taken);
  useOfferTour(
    'knowledge',
    offered.length > 0
      ? {
          name: 'Knowledgebase',
          label: 'Knowledgebase Tours',
          rank: TOUR_OFFER_RANK.mode,
          ownPanel: true,
          seen: allTaken,
          start: () => {
            if (engineRef.current.active || otherTour) return;
            track('UI', 'Opened', 'KnowledgeTours');
            openLearn();
          },
          onShown: () => track('UI', 'Opened', 'KnowledgeToursOffer'),
          icon: ICONS['first-page'],
        }
      : null,
  );

  // The tours on offer to this person, as Learn's lessons; each length is counted for them as Learn opens.
  useLearnLessons(
    KNOWLEDGE_LEARN_SOURCE,
    offered.length > 0
      ? offered.map((id) => ({
          id,
          title: KNOWLEDGE_TOUR_COPY[id].title,
          line: knowledgeTourLine(id, who),
          kind: 'tour' as const,
          icon: ICONS[id],
          done: taken(id),
          measureLength: () =>
            stepsLength(shownPlan(id, whoRef.current, judgesOnScreen(whoRef.current), isOnScreen)),
          start: () => begin(id),
        }))
      : null,
  );

  // Settings rerun: one tour newly on starts it, several open Learn (lib/knowledge-tours.ts).
  const beginRef = useLatest(begin);
  useEffect(() => {
    const onRelaunch = (event: Event) => {
      const ids = ((event as CustomEvent<KnowledgeToursRelaunch>).detail?.ids ?? []).filter((id) =>
        offeredRef.current.includes(id),
      );
      if (ids.length === 0) return;
      if (ids.length > 1) {
        track('UI', 'Opened', 'KnowledgeTours');
        openLearn();
        return;
      }
      beginRef.current(ids[0]!);
    };
    window.addEventListener(KNOWLEDGE_TOURS_RELAUNCH_EVENT, onRelaunch);
    return () => window.removeEventListener(KNOWLEDGE_TOURS_RELAUNCH_EVENT, onRelaunch);
  }, [beginRef, offeredRef]);

  // Gone mid-tour: the views went away, another knowledgebase opened, or a writer's tour lost its edit rights. It ends
  // as skipped, putting back what it opened.
  const startedOn = useRef<{ documentId: string | null; write: boolean } | null>(null);
  useEffect(() => {
    if (!active) {
      startedOn.current = null;
      return;
    }
    startedOn.current ??= { documentId: ctx.documentId ?? null, write: who.write };
    const lostWrite = startedOn.current.write && !who.write;
    if (!usable || startedOn.current.documentId !== (ctx.documentId ?? null) || lostWrite) {
      debugLog('[knowledge-tours] gone', { id: subjectRef.current });
      engineRef.current.stop();
      endRef.current('skipped');
    }
  }, [active, usable, ctx.documentId, who.write, engineRef, endRef]);

  const copy = KNOWLEDGE_TOUR_COPY[subject];
  return (
    <>
      <TourStage
        engine={engine}
        ariaPrefix={`${copy.title} tour`}
        copy={{ outroEyebrow: copy.title, helpHref: helpArticleHref(copy.help), finish: 'Done' }}
      />
    </>
  );
}
