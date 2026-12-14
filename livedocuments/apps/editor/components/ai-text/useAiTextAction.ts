'use client';

// The suggestion's life (docs/specs/007-editor/ai-text-actions.md "The suggestion"; blueprint "Behaviour and state",
// "useAiTextAction"): idle, working (the ask under way, cancelled by a newer ask, Discard or the panel going), ready
// (the answered words shown) or failed (fixed words, with the key failure for the source line), back to idle on
// Accept or Discard. The words are picked once an action is chosen and kept for Try Again, which asks again with the
// same pick. The open document, tab, team and account are read from the editor's chrome store when the ask is sent.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { AiKeyFailure } from '@liveworkspace/ai/key-failure';
import { useEditorChromeStore } from '@/app/document/[id]/EditorContext';
import { restoreKept, stripKeep, type KeptBlock } from '@/lib/ai-text/ai-text-keep';
import { runTextAction, TextActionRefusal } from '@/lib/api/text-actions';
import { track } from '@/lib/telemetry';
import { AI_TEXT_ACCEPT_EVENT, AI_TEXT_WORDS, type AiTextChoice } from './ai-text-words';
import type { AiTextPicked, AiTextSurface } from './ai-text-surface';

export type AiTextState =
  | { phase: 'idle' }
  | { phase: 'working'; choice: AiTextChoice }
  | {
      phase: 'ready';
      choice: AiTextChoice;
      blocks: KeptBlock[];
      // The words as they were, for Show Original in the card.
      sent: KeptBlock[];
      overflows: boolean;
      original: boolean;
      // Why Accept did not write it (a hold, the words changed), the suggestion kept.
      note: string | null;
    }
  | {
      phase: 'failed';
      choice: AiTextChoice;
      message: string;
      keyFailure: AiKeyFailure | null;
      // A refusal of the words themselves (nothing to change) is not tried again.
      retry: boolean;
    };

export function useAiTextAction<P>(surface: AiTextSurface<P>, onDone: () => void) {
  const chrome = useEditorChromeStore();
  const [state, setState] = useState<AiTextState>({ phase: 'idle' });
  const asking = useRef<AbortController | null>(null);
  const picked = useRef<AiTextPicked<P> | null>(null);
  // The newest surface and close, read when the answer comes back.
  const latest = useRef({ surface, onDone });
  useLayoutEffect(() => {
    latest.current = { surface, onDone };
  });
  // Whether an ask or a suggestion is under way: going away meanwhile is a Discard (the words as they were).
  const live = useRef(false);
  useEffect(
    () => () => {
      asking.current?.abort();
      if (live.current) latest.current.surface.discard(picked.current);
    },
    [],
  );

  const ask = async (choice: AiTextChoice, again = false) => {
    asking.current?.abort();
    const pick = again && picked.current ? picked.current : latest.current.surface.pick();
    if ('why' in pick) {
      setState({ phase: 'failed', choice, message: pick.why, keyFailure: null, retry: false });
      return;
    }
    picked.current = pick;
    live.current = true;
    const editor = chrome.get();
    const accountId = editor.accountUserId;
    const documentId = editor.documentId;
    if (!accountId || !documentId) {
      setState({
        phase: 'failed',
        choice,
        message: AI_TEXT_WORDS.signIn,
        keyFailure: null,
        retry: false,
      });
      return;
    }
    const controller = new AbortController();
    asking.current = controller;
    setState({ phase: 'working', choice });
    const teamId = editor.documentTeamId;
    try {
      const answer = await runTextAction(
        accountId,
        {
          documentId,
          tabId: editor.activeTab.id,
          action: choice.action,
          ...(choice.tone ? { tone: choice.tone } : {}),
          ...(choice.language ? { language: choice.language } : {}),
          ...(choice.prompt ? { prompt: choice.prompt } : {}),
          blocks: stripKeep(pick.blocks),
          ...(pick.maxChars ? { maxChars: pick.maxChars } : {}),
          ...(teamId ? { teamId } : {}),
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      const blocks = restoreKept(pick.blocks, answer.blocks);
      const shown = latest.current.surface.show(pick, blocks);
      setState({
        phase: 'ready',
        choice,
        blocks,
        sent: pick.blocks,
        overflows: shown.overflows,
        original: false,
        note: null,
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      const refusal = error instanceof TextActionRefusal ? error : null;
      setState({
        phase: 'failed',
        choice,
        message: refusal?.message ?? AI_TEXT_WORDS.failed,
        keyFailure: refusal?.aiKey ?? null,
        retry: true,
      });
    }
  };

  const finish = () => {
    live.current = false;
    picked.current = null;
    setState({ phase: 'idle' });
    latest.current.onDone();
  };

  const accept = () => {
    if (state.phase !== 'ready' || !picked.current) return;
    const done = latest.current.surface.accept(picked.current, state.blocks);
    if (!done.ok) {
      setState({ ...state, note: done.why });
      return;
    }
    track('Element', 'Changed', AI_TEXT_ACCEPT_EVENT[state.choice.action]);
    finish();
  };

  const discard = () => {
    asking.current?.abort();
    latest.current.surface.discard(picked.current);
    finish();
  };

  const tryAgain = () => {
    if (state.phase === 'ready' || state.phase === 'failed') void ask(state.choice, true);
  };

  const toggleOriginal = () => {
    if (state.phase !== 'ready' || !picked.current) return;
    latest.current.surface.showOriginal(picked.current, !state.original);
    setState({ ...state, original: !state.original });
  };

  return {
    state,
    ask: (choice: AiTextChoice) => void ask(choice),
    accept,
    discard,
    tryAgain,
    toggleOriginal,
  };
}
