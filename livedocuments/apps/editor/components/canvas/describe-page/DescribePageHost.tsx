'use client';

// Describe a Page bound to the editor (docs/specs/007-editor/describe-a-page.md "The dialog"; blueprint "The editor"):
// the open document, tab, team and account read from the editor's chrome store when the words are sent, the api's
// draft made into the page through the page edits of the view as it is then (its newest render, so a peer's edit
// meanwhile is built on), in the brand kit the tab wears (draft-brand.ts), Contents told a page is coming so it marks it
// here, and a toast saying what was made. The agents' engine the page is made through loads with the dialog, never
// with the editor.
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import type { PageKind } from '@livedocuments/document';
import { useEditorChromeStore } from '@/app/document/[id]/EditorContext';
import type { PagesModeView } from '@/hooks/editor/usePagesMode';
import type { PageContents } from '@/hooks/ui/usePageContents';
import { useToast } from '@/hooks/ui/useToast';
import { draftPage } from '@/lib/api/page-drafts';
import { draftBrand } from '@/lib/brand-kit/draft-brand';
import { DescribePageDialog, type MakePage } from './DescribePageDialog';
import { DESCRIBE_PAGE_WORDS } from './describe-page-words';

const loadEngine = () => import('@livedocuments/edit-operations/pages');

export function DescribePageHost({
  kind,
  view,
  contents,
  switcher,
  after,
  onClose,
  onMade,
}: {
  kind: PageKind;
  view: PagesModeView;
  // Contents, when it opened from its foot: told the page is coming, which goes after its page here.
  contents?: PageContents;
  // The One Slide / Whole Deck switch, under the title.
  switcher?: ReactNode;
  // The page the new one goes after, when the opener names it (a sign-in's return).
  after?: string;
  onClose: () => void;
  // Once the page is made: the phone's Contents sheet, which holds this dialog, closes so the page is seen.
  onMade?: () => void;
}) {
  const chrome = useEditorChromeStore();
  const toast = useToast();
  // The newest view and Contents, for the edit made once the words come back.
  const latest = useRef({ view, contents });
  useLayoutEffect(() => {
    latest.current = { view, contents };
  });
  // Loaded as the dialog opens, so it is in hand by the time the words come back.
  const engine = useRef<ReturnType<typeof loadEngine> | null>(null);
  useEffect(() => {
    engine.current ??= loadEngine();
    // The kit the tab wears, asked as the dialog opens so it is in hand when the page lands (none read without one).
    const editor = chrome.get();
    void draftBrand({ tab: editor.activeTab, teamId: editor.documentTeamId ?? null });
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- once, as the dialog opens
  }, []);

  const make: MakePage = async (prompt, signal) => {
    const editor = chrome.get();
    const accountId = editor.accountUserId;
    const documentId = editor.documentId;
    if (!accountId || !documentId) return false;
    const teamId = editor.documentTeamId;
    const { draft } = await draftPage(
      accountId,
      {
        prompt,
        documentId,
        tabId: editor.activeTab.id,
        kind,
        ...(teamId ? { teamId } : {}),
      },
      signal,
    );
    const ops = await (engine.current ??= loadEngine());
    const brand = await draftBrand({ tab: chrome.get().activeTab, teamId: teamId ?? null });
    if (signal.aborted) return false;
    const { view: now, contents: list } = latest.current;
    const add = now.edit?.addDraftedPage;
    if (!add) return false;
    list?.expectAdded();
    if (!add(draft, ops, after ?? list?.current ?? undefined, brand)) return false;
    toast.success(DESCRIBE_PAGE_WORDS[kind].made(draft.kind === 'layout' ? draft.label : null));
    onMade?.();
    return true;
  };

  return <DescribePageDialog kind={kind} make={make} onClose={onClose} switcher={switcher} />;
}
