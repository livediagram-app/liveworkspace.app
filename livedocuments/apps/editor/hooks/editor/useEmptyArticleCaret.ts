// An empty article opens with the caret in its title (docs/specs/007-editor/article-pages.md, Work Tracker 1651): a
// new document from Blank Article, a blank article template chosen for a tab, or an empty article's tab opened or
// switched to asks for the caret once, for someone who may write. Asked once per tab visit: an article emptied by
// deleting its writing keeps the caret where the person has it.
import { useEffect, useRef } from 'react';
import { pagesOf } from '@livedocuments/document';
import { emptyArticleToOpen } from '@/lib/article/article-key-route';
import { controlThatAsked } from '@/lib/article/article-late-focus';
import type { ArticlesView } from './useArticles';

export function useEmptyArticleCaret(
  tab: { id: string; pages?: unknown },
  articles: Pick<ArticlesView, 'editable' | 'flows' | 'requestFocus'> | null,
): void {
  const flow = articles?.editable ? emptyArticleToOpen(pagesOf(tab), articles.flows) : null;
  const visit = useRef<{ tab: string | null; offered: string | null }>({
    tab: null,
    offered: null,
  });
  const request = articles?.requestFocus;
  useEffect(() => {
    const seen = visit.current;
    if (seen.tab !== tab.id) {
      seen.tab = tab.id;
      seen.offered = null;
    }
    if (!flow || !request || seen.offered === flow) return;
    seen.offered = flow;
    // A late caret leaves focus the person has moved since (a menu opened as the document came up).
    request(flow, 'start', controlThatAsked());
  }, [tab.id, flow, request]);
}
