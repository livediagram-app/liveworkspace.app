'use client';

// A Draw with AI turn (docs/specs/024-agents/ai-drawing.md "The tool", "Follow-ups", "Writing it"; blueprint
// ai-drawing.md "The editor"): the prompt, the selection on the tab and the last written turns posted; the draft that
// comes back written at once when small, or kept as a preview for Accept, Try Again or Discard when large. Writing is
// the api's (one changeset, the person's AI credited); Undo reverts it. A follow-up while a preview waits replaces it,
// asking again with both prompts. Stop drops the answer unread.
import { useCallback, useEffect, useRef } from 'react';
import { AiRefusal, type AiChangeLine } from '@liveworkspace/ask/ai-turns';
import {
  AI_DRAW_PROMPT_MAX,
  AI_DRAW_SELECTION_MAX,
  AI_DRAW_TURNS_MAX,
  AI_DRAW_TURN_REFS_MAX,
  AI_DRAW_WORDS,
  type AiDrawDraft,
  type AiDrawTurn,
} from '@livediagram/api-schema';
import { apiRevertChangeset } from '@/lib/api/changesets';
import { track } from '@/lib/telemetry';
import { applyAiDraw, planAiDraw } from './ai-draw-client';
import { namedLines, namesToGive, namesToRestore, type AiDrawNames } from './ai-draw-names';
import {
  aiDrawOutcome,
  aiDrawThread,
  clearAiDrawThread,
  setAiDrawOutcome,
  startAiDrawTurn,
  updateAiDrawTurn,
} from './ai-draw-thread';

export type AiDrawRunOptions = {
  ownerId: string;
  documentId: string;
  tabId: string;
  shareCode: string | null;
  teamId: string | null;
  builtIn: boolean;
  /** The tab's element ids now, and the selection on it (ids). */
  elementIds: () => ReadonlySet<string>;
  selection: () => readonly string[];
  /** The changeset toast's Show framing: the tab, then the ids, framed no closer than 100%. */
  revealInView?: (tabId: string, ids: readonly string[]) => void;
  /** The canvas's and tabs' names, read and given through the editor's own renames (ai-drawing.md "Naming"). */
  naming?: AiDrawNaming;
};

export type AiDrawNaming = {
  documentName: () => string;
  /** A tab's name now; null when the tab is gone or connected to a file (its name is its own). */
  tabName: (tabId: string) => string | null;
  nameDocument: (name: string) => void;
  /** Names a tab without a step in the person's Cmd/Ctrl+Z history, as a first label's naming does. */
  nameTab: (tabId: string, name: string) => void;
};

// Gives each name: the canvas's and the tab's.
function giveNames(naming: AiDrawNaming, tabId: string, names: AiDrawNames): void {
  if (names.document) naming.nameDocument(names.document.to);
  if (names.tab) naming.nameTab(tabId, names.tab.to);
}

// How long a written result is waited for on the canvas before it is brought into view anyway: the write answers
// before the room has relayed what it added.
const REVEAL_WAIT_MS = 2000;
const REVEAL_STEP_MS = 100;

export type AiDrawRun = {
  ask: (prompt: string) => boolean;
  accept: (turnId: string) => void;
  tryAgain: (turnId: string) => void;
  discard: (turnId: string) => void;
  undo: (turnId: string) => void;
  stop: () => void;
  clear: () => void;
};

const failureOf = (e: unknown) => ({
  status: 'failed' as const,
  failure:
    e instanceof AiRefusal
      ? { message: e.message, aiKey: e.aiKey }
      : {
          message: e instanceof TypeError ? AI_DRAW_WORDS.offline : AI_DRAW_WORDS.failed,
          aiKey: null,
        },
});

const linesOf = (draft: AiDrawDraft): AiChangeLine[] =>
  draft.lines.map((text) => ({ text, ok: true }));

/** The written turns before this one, as the AI is told them: what each asked, did and touched. */
function earlierTurns(tabId: string): AiDrawTurn[] {
  return aiDrawThread(tabId)
    .flatMap((t) => {
      const outcome = aiDrawOutcome(tabId, t.id);
      if (!outcome || outcome.state !== 'applied' || t.undone) return [];
      return [
        {
          prompt: t.instruction,
          summary: outcome.draft.summary,
          refs: outcome.draft.touched.slice(0, AI_DRAW_TURN_REFS_MAX),
        },
      ];
    })
    .slice(-AI_DRAW_TURNS_MAX);
}

export function useAiDrawRun(opts: AiDrawRunOptions): AiDrawRun {
  const live = useRef(opts);
  useEffect(() => {
    live.current = opts;
  });
  const running = useRef<{ tabId: string; turnId: string; abort: AbortController } | null>(null);

  // Writes a turn's draft; a refusal (the canvas changed, someone holds part of it) fails the turn.
  const write = useCallback(
    async (tabId: string, turnId: string, draft: AiDrawDraft, how: 'Accept' | 'Direct') => {
      const o = live.current;
      setAiDrawOutcome(tabId, turnId, { draft, state: 'applying', changesetId: null });
      try {
        const written = await applyAiDraw(o.ownerId, o.documentId, tabId, o.shareCode, {
          operations: draft.operations,
          base: draft.base,
          summary: draft.summary,
        });
        // A create names a still-default canvas and tab after its title (ai-drawing.md "Naming"), once written.
        const naming = live.current.naming;
        const named =
          naming && written.changeset && draft.mode === 'create'
            ? namesToGive({
                title: draft.title,
                documentName: naming.documentName(),
                tabName: naming.tabName(tabId),
              })
            : {};
        if (naming) giveNames(naming, tabId, named);
        setAiDrawOutcome(tabId, turnId, {
          draft,
          state: 'applied',
          changesetId: written.changeset?.id ?? null,
          ...(named.document || named.tab ? { named } : {}),
        });
        const said = namedLines(named);
        updateAiDrawTurn(tabId, turnId, {
          steps: written.changeset ? 1 : 0,
          ...(said.length ? { lines: [...linesOf(draft), ...said] } : {}),
        });
        track('UI', 'Applied', how === 'Accept' ? 'AiDrawAccept' : 'AiDrawDirect');
        // The editor that asked brings the result into view (docs/specs/024-agents/ai-drawing.md "Writing it"),
        // once the room has relayed it.
        const ids = draft.touched;
        if (ids.length) {
          const reveal = (left: number) => {
            const here = live.current;
            const arrived = here.tabId !== tabId || ids.some((id) => here.elementIds().has(id));
            if (arrived || left <= 0) here.revealInView?.(tabId, ids);
            else setTimeout(() => reveal(left - REVEAL_STEP_MS), REVEAL_STEP_MS);
          };
          reveal(REVEAL_WAIT_MS);
        }
      } catch (e) {
        setAiDrawOutcome(tabId, turnId, null);
        updateAiDrawTurn(tabId, turnId, { ...failureOf(e), lines: [] });
      }
    },
    [],
  );

  const send = useCallback(
    (prompt: string, shown: string): boolean => {
      const o = live.current;
      if (running.current) return false;
      const { tabId } = o;
      const held = o.elementIds();
      const selection = o
        .selection()
        .filter((id) => held.has(id))
        .slice(0, AI_DRAW_SELECTION_MAX);
      const turns = earlierTurns(tabId);
      const turnId = startAiDrawTurn(tabId, shown);
      track('UI', 'Used', held.size === 0 ? 'AiDrawCreate' : 'AiDrawEdit');
      const abort = new AbortController();
      running.current = { tabId, turnId, abort };
      void (async () => {
        try {
          const answer = await planAiDraw(
            o.ownerId,
            o.documentId,
            tabId,
            o.shareCode,
            {
              prompt,
              ...(selection.length ? { selection } : {}),
              ...(turns.length ? { turns } : {}),
              ...(o.teamId ? { teamId: o.teamId } : {}),
              ...(o.builtIn ? { ai: 'built-in' as const } : {}),
            },
            abort.signal,
          );
          if (abort.signal.aborted) return;
          if (!answer.draft) {
            updateAiDrawTurn(tabId, turnId, {
              status: 'done',
              reply: answer.reply || AI_DRAW_WORDS.nothing,
              provider: answer.provider,
            });
            return;
          }
          const draft = answer.draft;
          updateAiDrawTurn(tabId, turnId, {
            status: 'done',
            reply: draft.reply,
            lines: linesOf(draft),
            provider: answer.provider,
          });
          if (draft.large)
            setAiDrawOutcome(tabId, turnId, { draft, state: 'preview', changesetId: null });
          else await write(tabId, turnId, draft, 'Direct');
        } catch (e) {
          if (abort.signal.aborted) return;
          updateAiDrawTurn(tabId, turnId, failureOf(e));
        } finally {
          if (running.current?.turnId === turnId) running.current = null;
        }
      })();
      return true;
    },
    [write],
  );

  const ask = useCallback(
    (raw: string): boolean => {
      const prompt = raw.trim().slice(0, AI_DRAW_PROMPT_MAX);
      if (!prompt || running.current) return false;
      const tabId = live.current.tabId;
      const turns = aiDrawThread(tabId);
      const newest = turns[turns.length - 1];
      const waiting = newest ? aiDrawOutcome(tabId, newest.id) : null;
      if (newest && waiting?.state === 'preview') {
        // A follow-up to a waiting preview replaces it: the canvas never changed, so the AI is asked again with both.
        setAiDrawOutcome(tabId, newest.id, { ...waiting, state: 'discarded' });
        updateAiDrawTurn(tabId, newest.id, { lines: [] });
        return send(`${newest.instruction}\n${prompt}`.slice(0, AI_DRAW_PROMPT_MAX), prompt);
      }
      return send(prompt, prompt);
    },
    [send],
  );

  const accept = useCallback(
    (turnId: string) => {
      const tabId = live.current.tabId;
      const outcome = aiDrawOutcome(tabId, turnId);
      if (outcome?.state !== 'preview') return;
      void write(tabId, turnId, outcome.draft, 'Accept');
    },
    [write],
  );

  const discard = useCallback((turnId: string) => {
    const tabId = live.current.tabId;
    const outcome = aiDrawOutcome(tabId, turnId);
    if (outcome?.state !== 'preview') return;
    setAiDrawOutcome(tabId, turnId, { ...outcome, state: 'discarded' });
    // A discarded preview changed nothing: its lines go.
    updateAiDrawTurn(tabId, turnId, { lines: [] });
    track('UI', 'Declined', 'AiDraw');
  }, []);

  const tryAgain = useCallback(
    (turnId: string) => {
      const tabId = live.current.tabId;
      const turn = aiDrawThread(tabId).find((t) => t.id === turnId);
      const outcome = aiDrawOutcome(tabId, turnId);
      if (!turn || running.current) return;
      if (outcome?.state === 'preview') {
        setAiDrawOutcome(tabId, turnId, { ...outcome, state: 'discarded' });
        updateAiDrawTurn(tabId, turnId, { lines: [] });
      }
      send(turn.instruction, turn.instruction);
    },
    [send],
  );

  const undo = useCallback((turnId: string) => {
    const o = live.current;
    const turns = aiDrawThread(o.tabId);
    const turn = turns[turns.length - 1];
    const outcome = aiDrawOutcome(o.tabId, turnId);
    if (!turn || turn.id !== turnId || turn.undone || !outcome?.changesetId) return;
    const tabId = o.tabId;
    void apiRevertChangeset(o.ownerId, o.documentId, outcome.changesetId, o.shareCode).then(
      () => {
        // The names it gave go back with the drawing, unless someone renamed them since.
        const naming = live.current.naming;
        if (naming && outcome.named)
          giveNames(
            naming,
            tabId,
            namesToRestore(outcome.named, {
              documentName: naming.documentName(),
              tabName: naming.tabName(tabId),
            }),
          );
        updateAiDrawTurn(tabId, turnId, { undone: true });
        track('UI', 'Undone', 'AiDraw');
      },
      () => {
        updateAiDrawTurn(tabId, turnId, {
          lines: [...turn.lines, { text: AI_DRAW_WORDS.undoFailed, ok: false }],
        });
      },
    );
  }, []);

  const stop = useCallback(() => {
    const run = running.current;
    if (!run) return;
    running.current = null;
    run.abort.abort();
    updateAiDrawTurn(run.tabId, run.turnId, { status: 'stopped' });
  }, []);

  const clear = useCallback(() => {
    if (running.current) return;
    clearAiDrawThread(live.current.tabId);
  }, []);

  return { ask, accept, tryAgain, discard, undo, stop, clear };
}
