// The panel's side of Ask (extension.md "Side panel" "Ask"): one port to the background for the panel's life, a
// question at a time, the answer filled in as its pieces arrive.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ASK_PORT } from '../background/ask';
import type { AskContext, AskQuestion, AskReply, AskSourceChip } from '../shared/ask';

const STOPPED = 'The answer stopped. Ask again.';

export type Turn = {
  question: string;
  answer: string;
  sources: AskSourceChip[];
  state: 'streaming' | 'done' | 'error';
  error: string | null;
};

export function useAsk() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const port = useRef<chrome.runtime.Port | null>(null);

  const onReply = useCallback((reply: AskReply) => {
    setTurns((all) => {
      const last = all.at(-1);
      if (!last || last.state !== 'streaming') return all;
      const next: Turn =
        reply.type === 'delta'
          ? { ...last, answer: last.answer + reply.text }
          : reply.type === 'sources'
            ? { ...last, sources: reply.sources }
            : reply.type === 'done'
              ? { ...last, state: 'done' }
              : { ...last, state: 'error', error: reply.message };
      return [...all.slice(0, -1), next];
    });
  }, []);

  const connect = useCallback(() => {
    if (port.current) return port.current;
    const opened = chrome.runtime.connect({ name: ASK_PORT });
    opened.onMessage.addListener((m: unknown) => onReply(m as AskReply));
    // The background restarted: the next question opens a new port, and the one in flight says it stopped.
    opened.onDisconnect.addListener(() => {
      port.current = null;
      onReply({ type: 'error', message: STOPPED });
    });
    port.current = opened;
    return opened;
  }, [onReply]);

  useEffect(
    () => () => {
      port.current?.disconnect();
      port.current = null;
    },
    [],
  );

  const ask = useCallback(
    (question: string, context: AskContext | null) => {
      const q = question.trim();
      if (!q) return;
      const history = turns
        .filter((t) => t.state === 'done')
        .map((t) => ({ question: t.question, answer: t.answer }));
      // A question asked while one is being answered stops that answer (background/ask.ts serveAsk).
      setTurns((all) => [
        ...all.map((t) =>
          t.state === 'streaming' ? { ...t, state: 'error' as const, error: STOPPED } : t,
        ),
        { question: q, answer: '', sources: [], state: 'streaming', error: null },
      ]);
      const message: AskQuestion = { question: q, context, history };
      connect().postMessage(message);
    },
    [turns, connect],
  );

  // A new chat closes the port, which stops the answer under way: none of it reaches the next question's.
  const clear = useCallback(() => {
    port.current?.disconnect();
    port.current = null;
    setTurns([]);
  }, []);
  const busy = turns.at(-1)?.state === 'streaming';
  return { turns, ask, clear, busy };
}
