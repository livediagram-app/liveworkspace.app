// Answering from the eval's recorded replies (docs/specs/007-editor/describe-a-document.md "Quality: the eval set";
// blueprint "Recorded replies"): a way of asking that hands back, in order, what a real model once wrote for a case,
// for the eval in CI (no model, no key) and for a local Worker started with DRAFTS_RECORDED=1, where both Describe
// routes answer from them so the features can be tried with no AI at all. Nothing is spent.
import type { AiDraft } from '@liveworkspace/ask/server';
import type { DocumentDraftKind } from '@livedocuments/api-schema';
import type { PageKind } from '@livedocuments/document';
import type { DraftAsk } from '../page-drafts/page-draft-steps';
import { EVAL_CASES, type EvalCase } from './eval/cases';

export const RECORDED_PROVIDER = 'recorded';

/** Hands back `replies` in order, one an ask, the last again once they run out (a retry of a reply already read). */
export function replay(replies: readonly string[], model: string): DraftAsk {
  let next = 0;
  return async () => {
    const text = replies[Math.min(next, replies.length - 1)] ?? '';
    next += 1;
    return { text, model };
  };
}

const aiOf = (ask: DraftAsk): AiDraft => ({
  provider: RECORDED_PROVIDER,
  ask: (request) => ask(request),
  charge: async () => null,
});

/** The case a request is answered from: the one with its very words, else the kind's first. */
export function caseFor(kind: DocumentDraftKind, prompt: string | null): EvalCase {
  const ofKind = EVAL_CASES.filter((c) => c.kind === kind);
  return (
    ofKind.find((c) => prompt !== null && c.input.prompt.trim() === prompt.trim()) ?? ofKind[0]!
  );
}

/** The recorded replies of one step of Describe a Document. */
export function recordedStepAi(
  kind: DocumentDraftKind,
  prompt: string | null,
  step: 'outline' | 'row' | 'page',
  index = 0,
): AiDraft {
  const c = caseFor(kind, prompt);
  if (step === 'outline') return aiOf(replay([c.replies.outline], c.model));
  if (step === 'row') {
    // Its own recorded row when it has one, else the outline's row of that place.
    const rows = c.replies.rows ?? [];
    const own = rows[index % Math.max(1, rows.length)];
    const outline = JSON.parse(c.replies.outline) as { rows?: unknown[] };
    const fallback = outline.rows?.[index % Math.max(1, outline.rows.length)] ?? {};
    return aiOf(replay([own ?? JSON.stringify(fallback)], c.model));
  }
  const pages = c.replies.pages;
  return aiOf(replay(pages[index % pages.length]!, c.model));
}

/** Describe a Page's recorded page: a body page of the kind's first case (a slide, an infographic page), or one
 *  written from the article case's sections (an article, a card). */
export function recordedPageAi(kind: PageKind, prompt: string): AiDraft {
  if (kind === 'slide' || kind === 'infographic') {
    const c = caseFor(kind, prompt);
    return aiOf(replay(c.replies.pages[Math.min(1, c.replies.pages.length - 1)]!, c.model));
  }
  const c = caseFor('article', null);
  const outline = JSON.parse(c.replies.outline) as { title?: string; summary?: string };
  const sections = c.replies.pages.map((p) => {
    const reply = JSON.parse(p[0] ?? '{}') as { markdown?: string };
    return reply.markdown ?? '';
  });
  const markdown = kind === 'flashcard' ? sections[0]!.split('\n\n')[0]! : sections.join('\n\n');
  return aiOf(
    replay(
      [JSON.stringify({ title: outline.title ?? '', subtitle: outline.summary ?? '', markdown })],
      c.model,
    ),
  );
}
