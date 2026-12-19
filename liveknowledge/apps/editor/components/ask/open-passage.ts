// Opening a page from Ask or Insights (docs/specs/030-knowledgebase/search-and-ask.md "What an answer shows"):
// Pages shows again, as a history entry (so Back returns to the answer), and the page opens at the passage's first
// block, lit for a moment (lib/knowledge/go-to-block.ts, the search result's own way in).
import type { EditorChromeStore } from '@/app/document/[id]/EditorContext';
import { goToBlock } from '@/lib/knowledge/go-to-block';
import { showKnowledgeView } from '@/lib/knowledge-ask/knowledge-view';

/** False when the page is no longer in the knowledgebase (or out of this session's reach). */
export function openPassage(chrome: EditorChromeStore, tab: string, block = ''): boolean {
  if (!chrome.get().tabs.some((t) => t.id === tab)) return false;
  showKnowledgeView('pages');
  goToBlock(() => chrome.get(), tab, block);
  return true;
}

/** The longest a page just added is waited for before it is opened (a render or two; a refusal never adds it). */
export const ADDED_PAGE_WAIT_MS = 5_000;

/** Opens a page just added (`commitTabs`): the store holds the last rendered value, so the page is opened once a
 *  render has put it there, at once when it already has. Work Tracker 1884: Write Page opened nothing, the new page
 *  not yet in the store. */
export function openAddedPage(chrome: EditorChromeStore, tab: string): void {
  if (openPassage(chrome, tab)) return;
  const stop = () => {
    unsubscribe();
    clearTimeout(timer);
  };
  const unsubscribe = chrome.subscribe(() => {
    if (openPassage(chrome, tab)) stop();
  });
  const timer = setTimeout(stop, ADDED_PAGE_WAIT_MS);
}
