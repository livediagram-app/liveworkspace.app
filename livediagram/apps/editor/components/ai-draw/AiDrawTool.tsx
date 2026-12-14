'use client';

// Draw with AI inside Tools (docs/specs/024-agents/ai-drawing.md "The tool"): the scope line saying what the next
// prompt works on, the try list before the first turn, each turn (the prompt, the AI's words, the Changes box, a
// waiting preview with Accept, Try Again and Discard, Undo on the newest written turn), and the shared Ask box with its
// AI pill at the foot. Signed out it asks for a sign-in; on a canvas kept Offline it says it works on saved ones.
import { useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import {
  AnswerWith,
  AskComposer,
  answeredBy,
  askAiChoiceStore,
  askAiView,
  useAskAiChoice,
} from '@liveworkspace/ask/composer';
import { AiSignedOut, AiTryList, AiTurn } from '@liveworkspace/ask/ai-turn-views';
import { useAiSource, type AiSourceEvent } from '@liveworkspace/settings-ui/ai-source';
import { AI_CREDIT_COSTS, usesAiCredits } from '@liveworkspace/subscription';
import { proOn } from '@liveworkspace/subscription-ui/flag';
import { Callout } from '@liveworkspace/ui/callout';
import {
  accountDoor,
  useEditorAiScope,
} from '@liveworkspace/workbench/components/ai/ai-source-scope';
import { requestOpenSettings } from '@liveworkspace/workbench/lib/open-settings';
import { selectionIds, type SelectionStore } from '@liveworkspace/workbench/lib/selection-store';
import { AI_DRAW_WORDS, aiDrawEmptyFrame } from '@livediagram/api-schema';
import type { Element, Tab } from '@livediagram/document';
import { connectionOf } from '@liveworkspace/workbench/components/connect/tab-connection';
import { useEditorContext } from '@/app/document/[id]/EditorContext';
import { track } from '@/lib/telemetry';
import { AiDrawPreview } from './AiDrawPreview';
import { aiDrawOutcome, aiDrawThread, subscribeAiDraw } from './ai-draw-thread';
import { useAiDrawRun } from './useAiDrawRun';

type Provider = Parameters<typeof answeredBy>[0];

// The thread follows a new turn while its foot is within this of the bottom.
const FOLLOW_WITHIN_PX = 80;

export type AiDrawScope = { kind: 'empty' | 'frame' | 'selection' | 'tab'; line: string };

/** What the next prompt works on, in fixed words (never the person's content). */
export function aiDrawScope(
  elements: readonly Element[],
  selection: readonly string[],
): AiDrawScope {
  if (elements.length === 0) return { kind: 'empty', line: 'Draws on this empty tab' };
  const held = new Set(elements.map((el) => el.id));
  const chosen = selection.filter((id) => held.has(id));
  if (aiDrawEmptyFrame(elements, chosen))
    return { kind: 'frame', line: 'Draws into the selected frame' };
  if (chosen.length === 1) return { kind: 'selection', line: 'Changes the selected element' };
  if (chosen.length > 1)
    return { kind: 'selection', line: `Changes the ${chosen.length} selected elements` };
  const n = elements.length;
  return { kind: 'tab', line: `Changes this tab (${n} element${n === 1 ? '' : 's'})` };
}

/** A tab's own name, for Draw with AI's naming; null when the tab is gone or connected to a file. */
export function tabNameOf(tabs: readonly Tab[], id: string): string | null {
  const tab = tabs.find((t) => t.id === id);
  return tab && !connectionOf(tab) ? tab.name : null;
}

export const AI_DRAW_SUGGESTIONS: Record<AiDrawScope['kind'], readonly string[]> = {
  empty: [
    'A login flow with error handling',
    'An org chart for a 12-person startup',
    'Microservices for an online shop',
  ],
  frame: [
    'A login flow with error handling',
    'A checkout flow with payment and confirmation',
    'A support ticket lifecycle',
  ],
  selection: [
    'Add error paths to these steps',
    'Put these in swimlanes by team',
    'Make these read top to bottom',
  ],
  tab: ['Add a retry loop where it can fail', 'Make the decisions diamonds', 'Tidy the layout'],
};

const openAiSettings = () => requestOpenSettings('ai');
const trackSource = (event: AiSourceEvent) =>
  event === 'opened'
    ? track('UI', 'Opened', 'AiSourceSettings')
    : track('UI', 'Added', 'AiSourceKey');

const NO_SELECTION: readonly string[] = [];
const NO_SUBSCRIBE = () => () => {};
function useSelection(store: SelectionStore | null | undefined): readonly string[] {
  const read = () => store?.get() ?? null;
  const now = useSyncExternalStore(store?.subscribe ?? NO_SUBSCRIBE, read, read);
  return useMemo(
    () => (now ? [...selectionIds(now.selectedId, now.multiSelectedIds)] : NO_SELECTION),
    [now],
  );
}

export function AiDrawTool({
  signedIn,
  sync,
}: {
  signedIn: boolean;
  sync: (() => Promise<void>) | null;
}) {
  useEffect(() => {
    track('UI', 'Opened', 'AiDraw');
  }, []);
  const ctx = useEditorContext();
  if (!signedIn)
    return (
      <AiSignedOut
        marker="ai-draw"
        description="Describe a diagram and AI draws it, or say what to change, once you are signed in."
      />
    );
  if (sync)
    return (
      <div className="px-4 pb-5 pt-1">
        <Callout
          tone="info"
          size="md"
          title="Sync This Canvas First"
          action={{ label: 'Sync', onSelect: () => void sync() }}
        >
          {AI_DRAW_WORDS.offlineCanvas}
        </Callout>
      </div>
    );
  if (!ctx.documentId || ctx.can.level !== 'edit' || ctx.isReadOnly)
    return (
      <div className="px-4 pb-5 pt-1">
        <Callout tone="info" size="md" title="Only an Editor Can Draw">
          {AI_DRAW_WORDS.forbidden}
        </Callout>
      </div>
    );
  return <AiDrawSession documentId={ctx.documentId} />;
}

function AiDrawSession({ documentId }: { documentId: string }) {
  const ctx = useEditorContext();
  const tab = ctx.activeTab;
  const tabId = tab.id;
  const selection = useSelection(ctx.selectionStore);
  const scope = aiDrawScope(tab.elements, selection);
  const turns = useSyncExternalStore(
    subscribeAiDraw,
    () => aiDrawThread(tabId),
    () => aiDrawThread(tabId),
  );
  // Outcomes change beside the turns (a preview accepted); read on every store change.
  useSyncExternalStore(
    subscribeAiDraw,
    () => outcomeStamp(tabId),
    () => outcomeStamp(tabId),
  );
  const aiScope = useEditorAiScope();
  const choice = useAskAiChoice();
  const newest = turns[turns.length - 1];
  const { line, act } = useAiSource({
    request: accountDoor(),
    teamId: aiScope.teamId,
    failure: newest?.failure?.aiKey ?? null,
    openSettings: openAiSettings,
    track: trackSource,
  });
  const view = askAiView(line, choice);
  // The latest tab and selection, read when a prompt is sent.
  const latest = useRef({ tab, selection, tabs: ctx.tabs, documentName: ctx.documentName });
  useEffect(() => {
    latest.current = { tab, selection, tabs: ctx.tabs, documentName: ctx.documentName };
  });
  const run = useAiDrawRun({
    ownerId: ctx.selfParticipant.id,
    documentId,
    tabId,
    shareCode: ctx.sessionShareCode ?? null,
    teamId: aiScope.teamId,
    builtIn: view.using === 'built-in' && !!view.key,
    elementIds: () => new Set(latest.current.tab.elements.map((el) => el.id)),
    selection: () => latest.current.selection,
    revealInView: ctx.revealInView,
    // A create names a still-default canvas and tab through the editor's own renames (ai-drawing.md "Naming").
    naming: {
      documentName: () => latest.current.documentName,
      tabName: (id) => tabNameOf(latest.current.tabs, id),
      nameDocument: ctx.nameDocument,
      nameTab: ctx.nameTabQuietly,
    },
  });
  const asking = newest?.status === 'asking';

  const thread = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  useLayoutEffect(() => {
    const el = thread.current;
    if (el && following.current) el.scrollTop = el.scrollHeight;
  }, [turns]);
  const send = (text: string) => {
    following.current = true;
    return run.ask(text);
  };

  return (
    <div data-ai-draw-tool="" className="flex min-h-0 flex-1 flex-col">
      <div
        ref={thread}
        onScroll={(event) => {
          const el = event.currentTarget;
          following.current = el.scrollHeight - el.scrollTop - el.clientHeight <= FOLLOW_WITHIN_PX;
        }}
        className="relative flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 pb-3 pt-1"
      >
        {turns.length === 0 ? (
          <AiTryList
            marker="ai-draw"
            title="Describe It, AI Draws It"
            description="Draw a new diagram, or say what to change. AI only changes what you ask for."
            suggestions={AI_DRAW_SUGGESTIONS[scope.kind]}
            onPick={send}
          />
        ) : (
          turns.map((turn) => {
            const outcome = aiDrawOutcome(tabId, turn.id);
            const waiting = outcome?.state === 'preview' || outcome?.state === 'applying';
            return (
              <AiTurn
                key={turn.id}
                marker="ai-draw"
                turn={turn}
                working="Drawing…"
                changes={
                  outcome
                    ? outcome.draft.counts.added +
                      outcome.draft.counts.changed +
                      outcome.draft.counts.removed
                    : undefined
                }
                answered={
                  turn.provider === 'replay'
                    ? 'Recorded answers'
                    : answeredBy(turn.provider as Provider, undefined, line)
                }
                canUndo={
                  turn === newest &&
                  outcome?.state === 'applied' &&
                  !!outcome.changesetId &&
                  !turn.undone
                }
                onUndo={() => run.undo(turn.id)}
                onAskAgain={() => send(turn.instruction)}
                extra={
                  outcome && waiting && !outcome.draft.large ? (
                    <p
                      role="status"
                      className="mt-2 text-[12.5px] text-slate-600 dark:text-slate-400"
                    >
                      Applying…
                    </p>
                  ) : outcome && waiting ? (
                    <AiDrawPreview
                      tab={tab}
                      draft={outcome.draft}
                      busy={outcome.state === 'applying'}
                      onAccept={() => run.accept(turn.id)}
                      onTryAgain={() => {
                        following.current = true;
                        run.tryAgain(turn.id);
                      }}
                      onDiscard={() => run.discard(turn.id)}
                    />
                  ) : outcome?.state === 'discarded' ? (
                    <p className="mt-2 text-[12.5px] text-slate-600 dark:text-slate-400">
                      Discarded. Nothing was changed.
                    </p>
                  ) : null
                }
              />
            );
          })
        )}
      </div>
      <div className="shrink-0 px-4 pb-4 pt-2">
        <p
          data-ai-draw-scope={scope.kind}
          className="mb-1.5 truncate text-[12px] font-medium text-slate-600 dark:text-slate-400"
        >
          {scope.line}
        </p>
        <AskComposer
          label="Describe a diagram or a change"
          followUpLabel="Refine it, or ask for more"
          followUp={turns.length > 0}
          streaming={asking}
          onAsk={send}
          onStop={run.stop}
          onNewChat={turns.length > 0 ? run.clear : null}
          cost={
            proOn() && view.using === 'built-in' ? usesAiCredits(AI_CREDIT_COSTS.diagramDraw) : null
          }
          pill={
            <AnswerWith
              app="livediagram"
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
          {asking ? 'Drawing' : newest?.status === 'failed' ? (newest.failure?.message ?? '') : ''}
        </p>
      </div>
    </div>
  );
}

// A stamp of the tab's outcomes, so the view re-renders when one changes and the turns do not.
function outcomeStamp(tabId: string): string {
  return aiDrawThread(tabId)
    .map((t) => `${t.id}:${aiDrawOutcome(tabId, t.id)?.state ?? ''}`)
    .join('|');
}
