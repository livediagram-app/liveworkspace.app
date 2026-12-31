'use client';

// Ask AI from a card (docs/specs/026-plan/plan-board.md "The card layouts"): the composer's other side asks Plan AI
// about this card, on the tab's own Plan AI thread, so the answer is in the AI panel too. Its newest turn shows above
// the box. Loaded only once someone switches to Ask AI, so a card opens no faster or slower for it.
import { useSyncExternalStore } from 'react';
import {
  AnswerWith,
  AskComposer,
  answeredBy,
  askAiChoiceStore,
  askAiView,
  useAskAiChoice,
} from '@liveworkspace/ask/composer';
import { useAiSource, type AiSourceEvent } from '@liveworkspace/settings-ui/ai-source';
import {
  accountDoor,
  useEditorAiScope,
} from '@liveworkspace/workbench/components/ai/ai-source-scope';
import { requestOpenSettings } from '@liveworkspace/workbench/lib/open-settings';
import { useEditorContext } from '@/app/project/[id]/EditorContext';
import { usePlan } from '@/components/plan/PlanContext';
import { PlanAiTurn } from '@/components/plan-ai/PlanAiTurn';
import { usePlanAiHost } from '@/components/plan-ai/usePlanAiHost';
import { usePlanAiRun } from '@/components/plan-ai/usePlanAiRun';
import { planAiThread, subscribePlanAi } from '@/components/plan-ai/plan-ai-thread';
import { track } from '@/lib/telemetry';

type Provider = Parameters<typeof answeredBy>[0];

const openAiSettings = () => requestOpenSettings('ai');
const trackSource = (event: AiSourceEvent) =>
  event === 'opened'
    ? track('UI', 'Opened', 'AiSourceSettings')
    : track('UI', 'Added', 'AiSourceKey');

/** "About WI-142: what is left?": what Plan AI is sent, so it reads the card asked about. */
export const askAboutCard = (cardRef: string, text: string): string =>
  `About ${cardRef}: ${text.trim()}`;

export default function CardAskAi({ cardRef }: { cardRef: string }) {
  const ctx = useEditorContext();
  const plan = usePlan();
  const { role, latest } = usePlanAiHost(ctx, plan);
  const tabId = ctx.activeTab.id;
  const turns = useSyncExternalStore(
    subscribePlanAi,
    () => planAiThread(tabId),
    () => planAiThread(tabId),
  );
  const scope = useEditorAiScope();
  const choice = useAskAiChoice();
  const newest = turns[turns.length - 1];
  const { line, act } = useAiSource({
    request: accountDoor(),
    spaceId: scope.spaceId,
    failure: newest?.failure?.aiKey ?? null,
    openSettings: openAiSettings,
    track: trackSource,
  });
  const view = askAiView(line, choice);
  const { ask, stop, undo } = usePlanAiRun({
    tabId,
    latest,
    role,
    ownerId: ctx.selfParticipant.id,
    projectId: ctx.projectId ?? '',
    teamId: scope.teamId,
    builtIn: view.using === 'built-in' && !!view.key,
    undo: ctx.undo,
    undoMark: ctx.undoMark,
  });
  const asking = newest?.status === 'asking';
  // Only a turn asked about this card shows here; the rest stay in the AI panel.
  const mine = newest && newest.instruction.startsWith(`About ${cardRef}:`) ? newest : null;
  return (
    <div data-card-ask-ai="" className="flex flex-col gap-2">
      {mine ? (
        <div className="max-h-56 overflow-y-auto overscroll-contain rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
          <PlanAiTurn
            turn={mine}
            answered={answeredBy(mine.provider as Provider, undefined, line)}
            canUndo={mine.steps > 0 && !mine.undone}
            onUndo={() => undo(mine.id)}
            onAskAgain={() => ask(mine.instruction)}
          />
        </div>
      ) : null}
      <AskComposer
        label={role === 'view' ? `Ask AI about ${cardRef}` : `Ask or tell AI about ${cardRef}`}
        followUpLabel={`Ask AI more about ${cardRef}`}
        followUp={!!mine}
        streaming={asking}
        onAsk={(text) => {
          track('Plan', 'Opened', 'CardAskAi');
          return ask(askAboutCard(cardRef, text));
        }}
        onStop={stop}
        onNewChat={null}
        pill={
          <AnswerWith
            app="liveplanner"
            view={view}
            manage={act}
            onPick={(next) => {
              track('UI', 'Changed', next === 'built-in' ? 'AskAiBuiltIn' : 'AskAiKey');
              askAiChoiceStore.set(next);
            }}
          />
        }
      />
    </div>
  );
}
