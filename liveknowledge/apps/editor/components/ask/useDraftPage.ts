'use client';

// Draft a Page (docs/specs/030-knowledgebase/search-and-ask.md "It does not guess", insights.md "Questions nobody
// could answer"): a page titled from the question whose first line is "Draft, Not Verified". It is drafted by one more
// Ask call over the nearest passages, on the team's key or built-in AI. Where no AI answers (none here, AI off for the
// person, the call failed, or the pages hold nothing to draft from) no page is made (Work Tracker 1884: such pages were
// left holding the question alone): a toast says why and offers Write Page, a page titled from the question for the
// person to write in. An Editor's: without `makePages` nothing here runs. The same for an answer's Knowledge Gap card
// and an unanswered question's row. Once a page is made the question has one, so its row leaves Needs Attention
// (owner 2026-11-21). The button shows a spinner while the draft is written (the Ask call takes seconds).
import { useCallback, useEffect, useRef, useState } from 'react';
import { useEditorChromeStore } from '@/app/document/[id]/EditorContext';
import { useToast } from '@/hooks/ui/useToast';
import { questionKey } from '@liveknowledge/knowledge';
import { apiDismissKnowledgeQuestion } from '@/lib/api/knowledge';
import { apiAskKnowledge } from '@/lib/api/knowledge-ask';
import { draftPageForQuestion, writePageForQuestion } from '@/lib/knowledge-ask/make-page';
import { wantTitleFocus } from '@/lib/page-title-focus';
import type { AskOutcome } from '@/lib/api/knowledge-ask';
import { track } from '@/lib/telemetry';
import { openAddedPage, openPassage } from './open-passage';
import type { AskSession } from './useAskSession';

/** Why a question has no draft, in a toast's words, or null when the answer drafts the page. */
export function noDraftReason(
  outcome: AskOutcome | null,
  why: { hasAi: boolean; aiOn: boolean; askOff: AskSession['rights']['askOff'] },
): string | null {
  if (!why.aiOn) return 'AI is turned off for your account.';
  if (why.askOff === 'offline') return 'AI does not write in a knowledgebase kept in this browser.';
  if (why.askOff === 'signed-out') return 'Sign in to have AI write a draft.';
  if (!why.hasAi || !outcome) return 'No AI is set up here to write one.';
  if (outcome.type === 'error') return `The draft could not be written. ${outcome.message}`;
  // An answer citing no page that names what the pages lack is no draft: the pages hold nothing to draft from.
  if (!outcome.text.trim() || (outcome.sources.length === 0 && outcome.gaps.length > 0))
    return 'The pages hold nothing to draft it from.';
  return null;
}

export function useDraftPage(
  session: AskSession,
  /** Whether any AI answers here: the team's key, or built-in AI. */
  hasAi: boolean,
  /** Whether AI is on for this person (Settings › AI): off, nothing is asked of it. */
  aiOn = true,
  /** Told once Write Page has made its page and settled the question (Insights reads again, so its row leaves). */
  onWritten?: () => void,
): {
  /** The question a page is being drafted for now. */
  drafting: string | null;
  /** Resolves true once the page is made. */
  draft: (question: string) => Promise<boolean>;
} {
  const chrome = useEditorChromeStore();
  const toast = useToast();
  const [drafting, setDrafting] = useState<string | null>(null);
  const running = useRef<AbortController | null>(null);
  // Leaving the view stops the draft's Ask call; no page is made for it.
  useEffect(() => () => running.current?.abort(), []);

  // The question has a page now: its row leaves Needs Attention. A failure here leaves the row, nothing worse.
  const settle = useCallback(
    async (question: string) => {
      const key = questionKey(question);
      if (key && session.rights.resolve)
        await apiDismissKnowledgeQuestion(session.who, session.documentId, key).catch(
          () => undefined,
        );
    },
    [session],
  );

  // Write Page: the page to write by hand, opened with the caret in its title.
  const writePage = useCallback(
    (question: string) => {
      const made = writePageForQuestion(chrome.get(), { question });
      if (!made.ok) {
        toast.error(made.reason);
        return;
      }
      track('Tab', 'Created', 'FromGap');
      void settle(question).then(() => onWritten?.());
      wantTitleFocus(made.id);
      openAddedPage(chrome, made.id);
    },
    [chrome, toast, settle, onWritten],
  );

  // No page without a draft: say why, and offer to write it by hand.
  const offerWrite = useCallback(
    (question: string, why: string) => {
      const key = `draft-page-none-${questionKey(question) ?? question}`;
      toast.action({
        key,
        message: `No draft for “${question}”. ${why}`,
        tone: 'warning',
        important: true,
        actions: [
          {
            label: 'Write Page',
            ariaLabel: `Write a page for ${question}`,
            onSelect: () => {
              toast.dismissAction(key);
              writePage(question);
            },
          },
        ],
      });
    },
    [toast, writePage],
  );

  const draft = useCallback(
    async (question: string): Promise<boolean> => {
      const { rights, who, documentId } = session;
      if (!rights.makePages || running.current) return false;
      const abort = new AbortController();
      running.current = abort;
      setDrafting(question);
      try {
        const outcome =
          hasAi && aiOn && rights.askOff === null
            ? await apiAskKnowledge(
                who,
                documentId,
                { question, draft: true },
                { signal: abort.signal },
              )
            : null;
        const why = noDraftReason(outcome, { hasAi, aiOn, askOff: rights.askOff });
        if (why !== null || outcome?.type !== 'done') {
          offerWrite(question, why ?? '');
          return false;
        }
        const made = draftPageForQuestion(chrome.get(), {
          question,
          draft: { text: outcome.text, sources: outcome.sources },
        });
        if (!made.ok) {
          toast.error(made.reason);
          return false;
        }
        track('Tab', 'Created', 'FromGap');
        await settle(question);
        toast.action({
          key: `draft-page-${made.id}`,
          message: `Drafted “${made.title}”`,
          actions: [
            {
              label: 'Open',
              ariaLabel: `Open ${made.title}`,
              onSelect: () => void openPassage(chrome, made.id),
            },
          ],
        });
        return true;
      } catch {
        // Aborted by leaving: nothing to say.
        return false;
      } finally {
        running.current = null;
        setDrafting(null);
      }
    },
    [session, hasAi, aiOn, chrome, toast, settle, offerWrite],
  );
  return { drafting, draft };
}
