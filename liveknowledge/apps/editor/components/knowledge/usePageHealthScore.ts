'use client';

// The current page's Health Score (docs/specs/030-knowledgebase/verification.md "In Page Health"), worked out by
// the knowledge package's `pageHealth`, the function the api runs for agents, from what the editor already holds:
// the page's trust, the saved writing's shape (read as primitives, so a typing commit inside a band renders
// nothing) and Page Health's read. No request of its own. The fixes are the ones this person may make.
import { useCallback, useMemo } from 'react';
import { savedArticleOf } from '@liveknowledge/document';
import { pageHealth, type PageHealthScore } from '@liveknowledge/knowledge';
import { useEditorChrome, useEditorChromeStore } from '@/app/document/[id]/EditorContext';
import { useIsOfflineDocument } from '@/hooks/persistence/useIsOfflineDocument';
import { articleHandleOf } from '@/lib/article/article-editor-store';
import { pageHealthFacts, pageShapeOf, sameShape } from '@/lib/knowledge/page-health-facts';
import { track } from '@/lib/telemetry';
import { showInsightsTopic } from '@/lib/knowledge-ask/insights-topic';
import { useHeldUntilRead } from './held-until-read';
import type { PageHealthFixes } from './PageHealthScore';
import type { KnowledgePerson, PageKnowledgeView } from './usePageKnowledge';
import { ownerOptionsOf } from './owner-options';
import { prefersReducedMotion } from '@liveworkspace/workbench/lib/motion-preference';

/** How many frames Add a Heading waits for the writing to open for editing. */
const HANDLE_FRAMES = 30;

/** `people` and `nameOf` are the editor's (useKnowledgePeople), for Set an Owner's picker: the Owner row's list. */
export function usePageHealthScore(
  page: PageKnowledgeView,
  people: readonly KnowledgePerson[],
  nameOf: (id: string | undefined) => string | undefined,
  colorOf?: (id: string | undefined) => string | undefined,
): {
  health: PageHealthScore;
  fixes: PageHealthFixes;
  offline: boolean;
} {
  const chrome = useEditorChromeStore();
  const documentId = useEditorChrome((s) => s.documentId);
  const offline = useIsOfflineDocument(documentId);
  const shape = useEditorChrome(
    (s) => pageShapeOf(savedArticleOf(s.pageTab)?.blocks, s.tabs),
    sameShape,
  );
  const mayWrite = useEditorChrome((s) => s.pageEditing.mayEdit);
  const { trust, reviewEvery, health: read, now, rights, verify, pageId, setFields } = page;
  const owner = trust.fields.owner;
  const ownerName = nameOf(owner);
  const ownerOptions = useMemo(
    () => ownerOptionsOf(people, owner, ownerName),
    [people, owner, ownerName],
  );
  const worked = useMemo(
    () => pageHealth(pageHealthFacts(trust, reviewEvery, shape, read), now),
    [trust, reviewEvery, shape, read, now],
  );
  // Changes once on a page switch: held on the score before until this page's own read is here (held-until-read.ts).
  const health = useHeldUntilRead(worked, offline || read !== undefined, pageId);
  const addHeading = useCallback(() => {
    track('UI', 'Used', 'HealthAddHeading');
    const editing = chrome.get().pageEditing;
    if (!editing.editing) editing.start();
    let frames = 0;
    // The schema loads with the writing's editor, never on the page's first load (document-lazy-load.test.ts).
    void import('@/lib/article/article-schema').then(({ articleSchema }) => {
      const tryInsert = () => {
        const flow = Object.keys(chrome.get().activeTab.articles ?? {})[0];
        const handle = flow ? articleHandleOf(flow) : undefined;
        if (handle) {
          handle.focus();
          handle.insert([articleSchema.nodes.paragraph.create({ style: 'h2' })]);
          return;
        }
        if (++frames < HANDLE_FRAMES) requestAnimationFrame(tryInsert);
      };
      requestAnimationFrame(tryInsert);
    });
  }, [chrome]);
  const fixes = useMemo<PageHealthFixes>(
    () => ({
      ...(rights.verify ? { verify: () => verify(pageId) } : {}),
      // Set an Owner's picker hangs from its own button (OwnerPicker.tsx), the Owner row's list in it.
      ...(rights.editFields
        ? {
            owner: {
              owner,
              options: ownerOptions,
              colorOf,
              onSet: (next: string | null) => setFields(pageId, { owner: next }, 'owner'),
            },
          }
        : {}),
      ...(mayWrite ? { heading: addHeading } : {}),
      // Open issues, for anyone who can read the page: the conflicts in Insights' Needs Attention, at
      // Disagreements; the comments where they sit under the page; its suggested edits in the rail.
      conflicts: () => {
        track('UI', 'Used', 'HealthShowConflicts');
        showInsightsTopic('attention', { show: 'conflicts' });
      },
      comments: () => {
        track('UI', 'Used', 'HealthShowComments');
        document.querySelector<HTMLElement>('[data-page-comments]')?.scrollIntoView({
          block: 'start',
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        });
      },
      suggestions: () => {
        track('UI', 'Used', 'HealthShowSuggestions');
        document.querySelector<HTMLElement>('[data-page-rail-suggestions]')?.scrollIntoView({
          block: 'nearest',
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        });
      },
    }),
    [
      rights.verify,
      rights.editFields,
      verify,
      pageId,
      mayWrite,
      addHeading,
      owner,
      ownerOptions,
      colorOf,
      setFields,
    ],
  );
  return { health, fixes, offline };
}
