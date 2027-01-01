'use client';

// What an open editor says about a diagram kept in GitHub (docs/specs/027-repositories/github-diagrams.md "In the
// editor"): a toast, once, for the last thing that happened to it (merged, closed, left open for an hour, main changed),
// and how a trip to GitHub ended, read from the address it came back to. A merge replaces the content, which loads the
// page again, so what was said is remembered in this browser rather than in the page.
import { useEffect, useRef } from 'react';
import { GITHUB_OUTCOMES, type GithubOutcome } from '@livediagram/api-schema';
import { useToast } from '@liveworkspace/ui/toast';
import {
  openToolFromTools,
  requestToolsView,
} from '@liveworkspace/workbench/components/chrome/tools-door';
import { useEditorContext } from '@/app/document/[id]/EditorContext';
import { useGithubKeep } from '@/lib/github-keep-store';
import { askGithubPanel } from './github-panel-door';
import { noticeWords } from './github-words';
import { GITHUB_TOOL_ID } from './useGithubTool';

/** Older than this, it is history rather than news: History and the pull request tell it. */
export const NOTICE_FRESH_MS = 5 * 60_000;
const SEEN_KEY = 'livediagram:github-notice:v1';
const HISTORY_TOOL_ID = 'item-history';

function seen(documentId: string, id: string): boolean {
  try {
    const last = `${documentId}:${id}`;
    if (window.localStorage.getItem(SEEN_KEY) === last) return true;
    window.localStorage.setItem(SEEN_KEY, last);
  } catch {
    // No storage: said again at the next load, which is better than never.
  }
  return false;
}

/** How the trip ended, taken out of the address so a reload says it no more. */
export function takeOutcome(): GithubOutcome | null {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const said = params.get('github');
  const outcome = GITHUB_OUTCOMES.find((o) => o === said) ?? null;
  if (said === null) return null;
  params.delete('github');
  const rest = params.toString();
  const { pathname, search } = window.location;
  window.history.replaceState(
    window.history.state,
    '',
    `${pathname}${search}${rest ? `#${rest}` : ''}`,
  );
  return outcome;
}

export function useGithubNotices(): void {
  const { documentId, documentName, hydrated } = useEditorContext();
  const toast = useToast();
  const view = useGithubKeep(documentId)?.view;
  const notice = view?.notice;
  const editor = view?.mayUnlock ?? false;
  useEffect(() => {
    if (!notice || !documentId || Date.now() - notice.at > NOTICE_FRESH_MS) return;
    if (seen(documentId, notice.id)) return;
    const words = noticeWords(notice, documentName.trim() || 'This diagram', editor);
    if (words.history)
      toast.action({
        key: 'github-notice',
        message: words.message,
        actions: [
          { label: 'Open History', onSelect: () => void openToolFromTools(HISTORY_TOOL_ID) },
        ],
      });
    else toast[words.tone](words.message);
  }, [notice, editor, documentId, documentName, toast]);

  const back = useRef(false);
  useEffect(() => {
    if (!hydrated || back.current) return;
    back.current = true;
    const outcome = takeOutcome();
    switch (outcome) {
      case 'signed-in':
        return askGithubPanel();
      case 'connected':
        toast.success('GitHub is connected.');
        return requestToolsView(GITHUB_TOOL_ID);
      case 'requested':
        return toast.info(
          'Asked. An owner of that GitHub organisation has to approve livediagram before it connects.',
        );
      case 'no-push':
        return toast.warning(
          "Nothing was connected: GitHub says you can't push to any of those repositories.",
        );
      case 'needs-pro':
        toast.info(
          'Nothing was connected: this space is on Free, and keeping diagrams in GitHub comes with Pro.',
        );
        return requestToolsView(GITHUB_TOOL_ID);
      case 'failed':
        return toast.error("That didn't finish on GitHub. Nothing changed. Try again.");
    }
  }, [hydrated, toast]);
}
