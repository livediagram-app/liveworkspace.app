'use client';

// Edit with AI (docs/specs/026-plan/plan-ai.md "The panel"): inside the footer's Tools, after Ask AI, the same Ask as
// Ask AI's (its question box and AI pill, @liveworkspace/ask/composer), on the open tab. Each turn shows what was asked,
// the answer, what its changes did, and an Undo that takes them back. A guest is asked to sign in; a Viewer asks and
// is answered, and nothing changes.
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import {
  AnswerWith,
  AskComposer,
  answeredBy,
  askAiChoiceStore,
  askAiView,
  useAskAiChoice,
} from '@liveworkspace/ask/composer';
import { useAiSource, type AiSourceEvent } from '@liveworkspace/settings-ui/ai-source';
import { AiSignedOut, AiTryList } from '@liveworkspace/ask/ai-turn-views';
import { CompactEmptyState, SparkleIcon } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import {
  accountDoor,
  useEditorAiScope,
} from '@liveworkspace/workbench/components/ai/ai-source-scope';
import { requestOpenSettings } from '@liveworkspace/workbench/lib/open-settings';
import { PLAN_AI_WORDS, type PlanAiKind } from '@liveplanner/items';
import { useEditorContext } from '@/app/project/[id]/EditorContext';
import { usePlan } from '@/components/plan/PlanContext';
import { track } from '@/lib/telemetry';
import { PlanAiTurn } from './PlanAiTurn';
import { usePlanAiHost } from './usePlanAiHost';
import { usePlanAiRun } from './usePlanAiRun';
import { planAiThread, subscribePlanAi } from './plan-ai-thread';

type Provider = Parameters<typeof answeredBy>[0];

// The thread follows a new turn while its foot is within this of the bottom.
const FOLLOW_WITHIN_PX = 80;

const openAiSettings = () => requestOpenSettings('ai');
const trackSource = (event: AiSourceEvent) =>
  event === 'opened'
    ? track('UI', 'Opened', 'AiSourceSettings')
    : track('UI', 'Added', 'AiSourceKey');

/** What each kind of tab is called, and what to try on it. */
const PLAN_AI_KIND_WORDS: Readonly<
  Record<PlanAiKind, { noun: string; does: string; suggestions: readonly string[] }>
> = {
  board: {
    noun: 'board',
    does: 'Ask about its cards, or tell AI to add, change or move them.',
    suggestions: [
      'Which cards have no assignee?',
      'Add cards for planning a team offsite',
      'Move every card that is due this week to the first column',
    ],
  },
  sheet: {
    noun: 'sheet',
    does: 'Ask about its numbers, or tell AI to fill cells, add formulas and totals, sort, format or chart them.',
    suggestions: [
      'Add a total under each column of numbers',
      'Make a chart of this data',
      'Start a monthly budget with income and spending',
    ],
  },
  form: {
    noun: 'form',
    does: 'Ask about its questions, or tell AI to add, reword or reorder them.',
    suggestions: [
      'Add a question asking for an email address',
      'Reword the questions to sound friendlier',
      'Make every question required',
    ],
  },
  dashboard: {
    noun: 'dashboard',
    does: 'Ask about its layout, or tell AI to add, remove or resize its rows and slots.',
    suggestions: [
      'Add a row with two slots at the top',
      'Make the first slot of the first row wider',
      'Put a note about this week in an empty slot',
    ],
  },
};

function SignedOut() {
  return (
    <AiSignedOut
      marker="plan-ai"
      description="Ask about this tab, or tell AI what to change, once you are signed in."
    />
  );
}

/** Edit with AI's view inside Tools (docs/specs/026-plan/plan-ai.md "In Tools"): the thread fills it, under Tools' own
 *  band (its name and Back). Opening it is Plan AI's Opened, as the panel's was. */
export function PlanAiToolView() {
  const ctx = useEditorContext();
  useEffect(() => {
    track('Plan', 'Opened', 'PlanAi');
  }, []);
  return (
    <div data-plan-ai-tool="" className="flex min-h-0 flex-1 flex-col">
      {ctx.accountUserId ? <PlanAiThread /> : <SignedOut />}
    </div>
  );
}

function PlanAiThread() {
  const ctx = useEditorContext();
  const plan = usePlan();
  const { kind, role, latest } = usePlanAiHost(ctx, plan);
  const tabId = ctx.activeTab.id;
  const turns = useSyncExternalStore(
    subscribePlanAi,
    () => planAiThread(tabId),
    () => planAiThread(tabId),
  );
  const scope = useEditorAiScope();
  const choice = useAskAiChoice();
  const failure = turns[turns.length - 1]?.failure?.aiKey ?? null;
  const { line, act } = useAiSource({
    request: accountDoor(),
    teamId: scope.teamId,
    failure,
    openSettings: openAiSettings,
    track: trackSource,
  });
  const view = askAiView(line, choice);
  const { ask, stop, undo, clear } = usePlanAiRun({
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
  const asking = turns[turns.length - 1]?.status === 'asking';

  const thread = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  useLayoutEffect(() => {
    const el = thread.current;
    if (el && following.current) el.scrollTop = el.scrollHeight;
  }, [turns]);

  if (!kind)
    return (
      <CompactEmptyState
        size="small"
        icon={<SparkleIcon size={16} />}
        title="Open a Board, Sheet, Form or Dashboard"
        description="AI works on the tab that is open."
        className="pb-4 pt-1"
      />
    );
  const words = PLAN_AI_KIND_WORDS[kind];
  const newest = turns[turns.length - 1];
  const send = (text: string) => {
    following.current = true;
    return ask(text);
  };
  return (
    <div data-plan-ai="" data-plan-ai-kind={kind} className="flex min-h-0 flex-1 flex-col">
      <div
        ref={thread}
        onScroll={(event) => {
          const el = event.currentTarget;
          following.current = el.scrollHeight - el.scrollTop - el.clientHeight <= FOLLOW_WITHIN_PX;
        }}
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 pb-3 pt-1"
      >
        {role === 'view' ? (
          <Callout tone="info" size="sm" title="You Can View This Plan">
            AI answers your questions, and changes nothing.
          </Callout>
        ) : null}
        {turns.length === 0 ? (
          // Centred in Tools' one height, as Ask AI's opening is, rather than hung at the top over an empty band.
          <div data-plan-ai-start="" className="flex flex-1 flex-col justify-center py-4">
            <AiTryList
              marker="plan-ai"
              description={role === 'view' ? `Ask about this ${words.noun}.` : words.does}
              suggestions={role === 'view' ? words.suggestions.slice(0, 1) : words.suggestions}
              onPick={send}
            />
          </div>
        ) : (
          turns.map((turn) => (
            <PlanAiTurn
              key={turn.id}
              turn={turn}
              answered={answeredBy(turn.provider as Provider, undefined, line)}
              canUndo={turn === newest && turn.steps > 0 && !turn.undone}
              onUndo={() => undo(turn.id)}
              onAskAgain={() => send(turn.instruction)}
            />
          ))
        )}
      </div>
      <div className="shrink-0 px-4 pb-4 pt-2">
        <AskComposer
          label={
            role === 'view'
              ? `Ask about this ${words.noun}`
              : `Ask or tell AI about this ${words.noun}`
          }
          followUpLabel="Ask or tell AI more"
          followUp={turns.length > 0}
          streaming={asking}
          onAsk={send}
          onStop={stop}
          onNewChat={turns.length > 0 ? clear : null}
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
        <p className="sr-only" role="status">
          {asking ? 'Working on it' : newest?.status === 'failed' ? PLAN_AI_WORDS.failed : ''}
        </p>
      </div>
    </div>
  );
}
