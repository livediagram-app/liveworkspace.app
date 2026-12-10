'use client';

// Ask from Search in liveknowledge (docs/specs/030-knowledgebase/search-and-ask.md "Ask from Search";
// liveworkspace/docs/specs/020-ask/ask.md "Ask from Search"): the universal search panel's Ask AI mode asks this
// knowledgebase's own Ask, as a new chat of the Ask view's conversation, so its answer cites the knowledgebase's
// passages and Open in Ask shows the Ask view with the same chat there to go on with. The conversation's code loads on
// the first question; while the field only searches, none of it is fetched.
import { useMemo } from 'react';
import {
  SEARCH_ASK_WORDS,
  useOnline,
  type SearchAskDoor,
  type SearchAskFound,
  type SearchAskOutcome,
} from '@liveworkspace/ask/search-ask';
import type { AskSource } from '@liveknowledge/api-schema';
import { useEditorChromeStore } from '@/app/document/[id]/EditorContext';
import { useAskSession, type AskSession } from '@/components/ask/useAskSession';
import { openPassage } from '@/components/ask/open-passage';
import { showKnowledgeView } from '@/lib/knowledge-ask/knowledge-view';
import { citationTitle, sourceHref } from '@/lib/knowledge-ask/source-item';
import type { AskConversation, AskTurnView } from '@/lib/knowledge-ask/ask-conversation';

export const KNOWLEDGE_SEARCH_ASK_WORDS = {
  offline: 'No Ask in an Offline Knowledgebase: it is kept in this browser.',
  cutShort: 'The answer stopped before it finished. Ask again.',
} as const;

/** Why this session cannot ask from Search; null when it can. */
export function knowledgeAskOff(session: AskSession | null, online: boolean): string | null {
  if (!session) return SEARCH_ASK_WORDS.signedOut;
  if (session.rights.askOff === 'offline') return KNOWLEDGE_SEARCH_ASK_WORDS.offline;
  if (session.rights.askOff === 'signed-out') return SEARCH_ASK_WORDS.signedOut;
  return online ? null : SEARCH_ASK_WORDS.offline;
}

/** A cited passage as a find: its page opens at the passage, an item of another app opens in that app. */
export function knowledgeFind(
  source: AskSource,
  question: string,
  documentId: string,
  go: { page: (tab: string, block: string) => void; href: (href: string) => void },
): SearchAskFound {
  const item = source.source;
  return {
    key: `${source.passageId}:${source.number}`,
    number: source.number,
    label: citationTitle(source),
    kind: item ? 'Item' : 'Page',
    ...(!item && source.headings.length > 0 ? { hint: source.headings.join(' › ') } : {}),
    open: item
      ? () => go.href(sourceHref(item, question, documentId))
      : () => go.page(source.tab, source.firstBlock),
  };
}

/** How a turn of the conversation ended, as Search shows it. `failureWords` names a failure. */
export function knowledgeOutcome(
  turn: AskTurnView | undefined,
  find: (source: AskSource) => SearchAskFound,
  failureWords: (turn: AskTurnView) => string,
): SearchAskOutcome {
  if (!turn || turn.status === 'stopped')
    return { type: 'error', kind: 'other', message: KNOWLEDGE_SEARCH_ASK_WORDS.cutShort };
  if (turn.status === 'failed')
    return { type: 'error', kind: turn.failure ?? 'other', message: failureWords(turn) };
  return {
    type: 'done',
    text: turn.text,
    found: turn.sources.map(find),
    by: turn.provider === 'built-in' ? 'Built-In AI' : turn.model || null,
  };
}

/** Ask `conversation` a new question; resolves when its turn ends. Leaving (the signal) stops nothing: the answer goes
 *  on into the Ask view, where Open in Ask finds it. */
export function askThrough(
  conversation: AskConversation,
  question: string,
  opts: { onDelta: (text: string) => void; signal: AbortSignal },
): Promise<AskTurnView | undefined> {
  conversation.reset();
  if (!conversation.ask(question)) return Promise.resolve(undefined);
  const id = conversation.getTurns().at(-1)!.id;
  return new Promise((resolve, reject) => {
    const unwatch = conversation.watchStream(id, opts.onDelta);
    let unsubscribe = () => {};
    const end = () => {
      unwatch();
      unsubscribe();
    };
    const check = () => {
      const turn = conversation.getTurns().find((t) => t.id === id);
      if (turn?.status === 'streaming') return;
      end();
      resolve(turn);
    };
    unsubscribe = conversation.subscribe(check);
    opts.signal.addEventListener('abort', () => {
      end();
      reject(new DOMException('Left the search panel.', 'AbortError'));
    });
  });
}

function navigateTo(href: string) {
  window.location.assign(href);
}

/** The door: this knowledgebase's Ask, and Open in Ask; null outside a knowledgebase. `onClose` closes the panel. */
export function useKnowledgeSearchAsk(onClose: () => void): SearchAskDoor | null {
  const session = useAskSession();
  const chrome = useEditorChromeStore();
  const online = useOnline();
  const unavailable = knowledgeAskOff(session, online);
  return useMemo<SearchAskDoor | null>(() => {
    if (!session) return null;
    const go = {
      page: (tab: string, block: string) => {
        onClose();
        openPassage(chrome, tab, block);
      },
      href: (href: string) => {
        onClose();
        navigateTo(href);
      },
    };
    return {
      unavailable,
      ask: async (question, opts) => {
        const [{ askConversationFor }, { askFailureWords }] = await Promise.all([
          import('@/lib/knowledge-ask/ask-session-store'),
          import('@/lib/knowledge-ask/ask-failure-words'),
        ]);
        opts.signal.throwIfAborted();
        const turn = await askThrough(
          askConversationFor(session.who, session.documentId),
          question,
          opts,
        );
        return knowledgeOutcome(
          turn,
          (source) => knowledgeFind(source, question, session.documentId, go),
          (t) =>
            askFailureWords(t.failure ?? 'other', {
              manageAi: session.rights.manageAi,
              provider: t.provider,
            }).text,
        );
      },
      openInAsk: () => {
        onClose();
        showKnowledgeView('ask');
      },
    };
  }, [session, chrome, unavailable, onClose]);
}
