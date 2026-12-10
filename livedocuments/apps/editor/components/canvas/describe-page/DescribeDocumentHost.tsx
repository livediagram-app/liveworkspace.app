'use client';

// Describe a Document bound to the editor (docs/specs/007-editor/describe-a-document.md; blueprint "The editor"): each
// step asked of `POST /api/document-drafts` as the open document, tab and team are when it is sent, and the pages
// landed through the page edits of the view as it is then (its newest render, so a peer's edit meanwhile is built
// on). Before they land the tab as stored is kept as a Before an AI edit version naming the person; then the pages,
// fitted and checked, land as one edit (in the brand kit the tab wears, draft-brand.ts: a deck built on its blank tab
// with the kit's logo on its title slide), a slide's speaker notes go to the deck, and a toast says what was made. The
// engine and the fit load with the dialog, never with the editor.
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import {
  DOCUMENT_DRAFT_ROWS_MAX,
  type DocumentDraftKind,
  type DocumentDraftRequest,
  type DocumentDraftResponse,
} from '@livedocuments/api-schema';
import { MAX_PAGES } from '@livedocuments/document';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { useEditorChromeStore } from '@/app/document/[id]/EditorContext';
import type { PagesModeView } from '@/hooks/editor/usePagesMode';
import { useToast } from '@/hooks/ui/useToast';
import { draftDocumentStep } from '@/lib/api/document-drafts';
import { apiBeforeAiEdit } from '@/lib/api/versions';
import { draftBrand } from '@/lib/brand-kit/draft-brand';
import { placeBrandLogo } from '@/components/dialogs/page-design/brand-door';
import { DescribeDocumentDialog, type DescribeDocumentAsks } from './DescribeDocumentDialog';
import { madeToast } from './describe-document-words';

const loadEngine = async () => {
  const [pages, lint] = await Promise.all([
    import('@livedocuments/edit-operations/pages'),
    import('@livedocuments/diagram-lint'),
  ]);
  return {
    withDraftedPage: pages.withDraftedPage,
    withDraftedDocument: pages.withDraftedDocument,
    fitDraftedTexts: lint.fitDraftedTexts,
  };
};

// An answer that is not the step's: the api and the editor disagree, said as a failure.
const wrongAnswer = () => new Error('describe a document: unexpected answer');

/** How many more pages the tab holds for this build: an article flows on as many as it needs. */
export const roomFor = (kind: DocumentDraftKind, pages: number, blank: boolean) =>
  kind === 'article'
    ? DOCUMENT_DRAFT_ROWS_MAX
    : Math.min(DOCUMENT_DRAFT_ROWS_MAX, MAX_PAGES - pages + (blank ? 1 : 0));

export function DescribeDocumentHost({
  kind,
  view,
  switcher,
  blank,
  after,
  prompt,
  auto = false,
  onClose,
  onMade,
}: {
  kind: DocumentDraftKind;
  view: PagesModeView;
  switcher?: ReactNode;
  // The tab holds only its blank page: the pages take its place, in the outline's Look.
  blank: boolean;
  // The page the pages go after, when the opener names it (a sign-in's return).
  after?: string;
  // Another app's Send To: the words to open with, and whether to run Make Outline then Build without a press.
  prompt?: string;
  auto?: boolean;
  onClose: () => void;
  onMade?: () => void;
}) {
  const chrome = useEditorChromeStore();
  const toast = useToast();
  const latest = useRef(view);
  useLayoutEffect(() => {
    latest.current = view;
  });
  const engine = useRef<ReturnType<typeof loadEngine> | null>(null);
  useEffect(() => {
    engine.current ??= loadEngine();
    // The kit the tab wears, asked as the dialog opens so it is in hand when the pages land (none read without one).
    const editor = chrome.get();
    void draftBrand({ tab: editor.activeTab, teamId: editor.documentTeamId ?? null });
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- once, as the dialog opens
  }, []);

  // One step as the editor is now: its account, document, tab and team.
  const step = async (
    ask: DocumentDraftRequest extends infer R
      ? R extends unknown
        ? Omit<R, 'documentId' | 'tabId' | 'kind' | 'teamId'>
        : never
      : never,
    signal: AbortSignal,
  ): Promise<DocumentDraftResponse> => {
    const editor = chrome.get();
    const accountId = editor.accountUserId;
    const documentId = editor.documentId;
    if (!accountId || !documentId) throw new Error('describe a document: not signed in');
    const teamId = editor.documentTeamId;
    const request = {
      ...ask,
      documentId,
      tabId: editor.activeTab.id,
      kind,
      ...(teamId ? { teamId } : {}),
    };
    return draftDocumentStep(accountId, request, signal);
  };

  const asks: DescribeDocumentAsks = {
    outline: async (input, signal) => {
      const answer = await step({ step: 'outline', ...input }, signal);
      if (!('outline' in answer)) throw wrongAnswer();
      return answer.outline;
    },
    row: async (input, outline, index, signal) => {
      const answer = await step({ step: 'row', ...input, outline, index }, signal);
      if (!('row' in answer)) throw wrongAnswer();
      return answer.row;
    },
    page: async (outline, index, used, signal) => {
      const answer = await step({ step: 'page', outline, index, used }, signal);
      if (!('page' in answer)) throw wrongAnswer();
      return answer.page;
    },
    land: async (outline, pages) => {
      const editor = chrome.get();
      const documentId = editor.documentId;
      if (!documentId) return false;
      const ops = await (engine.current ??= loadEngine());
      // The tab as it stood, kept for Restore: a version that could not be kept never stops the pages.
      try {
        await apiBeforeAiEdit(
          { ownerId: editor.selfParticipant.id, shareCode: editor.sessionShareCode },
          documentId,
          editor.activeTab.id,
        );
      } catch (error) {
        debugLog('[page] before-ai version not kept', { error: String(error) });
      }
      // The kit the tab wears; a deck built on its blank tab makes its title slide, which takes the kit's logo.
      const brand = await draftBrand({
        tab: editor.activeTab,
        teamId: editor.documentTeamId ?? null,
        titleSlide: blank && kind === 'slide',
        placeLogo: (logo) => placeBrandLogo(editor.selfParticipant.id, documentId, logo),
      });
      const now = latest.current;
      const add = now.edit?.addDraftedDocument;
      if (!add) return false;
      const made = add({ kind, outline, pages }, ops, after, brand);
      if (!made) return false;
      if (made.notes.length > 0) now.deck?.adoptNotes(made.notes);
      toast.success(madeToast(kind, made.pageIds.length));
      onMade?.();
      return true;
    },
  };

  return (
    <DescribeDocumentDialog
      kind={kind}
      asks={asks}
      showLook={blank && kind !== 'article'}
      room={roomFor(kind, view.pages.length, blank)}
      switcher={switcher}
      onClose={onClose}
      {...(prompt ? { prompt, auto } : {})}
    />
  );
}
