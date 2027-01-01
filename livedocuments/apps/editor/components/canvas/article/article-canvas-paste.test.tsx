// @vitest-environment jsdom
import { NodeSelection, TextSelection } from 'prosemirror-state';
import { vi } from 'vitest';
import { layOutPages, MAX_ELEMENTS_PER_TAB, pagesOf, type Tab } from '@livedocuments/document';
import { setArticleCapsToast } from '@liveworkspace/document-editor/lib/article/article-caps-notice';
import { describeCanvasPaste } from '@liveworkspace/editor-suites/canvas-paste-suite';
import { useClipboard } from '@/hooks/canvas/useClipboard';
import { useArticles } from '@/hooks/editor/useArticles';
import { CLIPBOARD_KIND, MAX_CLIPBOARD_ELEMENTS } from '@/lib/clipboard-payload';
import ArticleEditor from './ArticleEditor';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn(), titleCaseType: (s: string) => s }));

describeCanvasPaste({
  kind: CLIPBOARD_KIND,
  ArticleEditor,
  useArticles,
  useClipboard,
  setArticleCapsToast,
  layOut: (tab: Tab) => layOutPages(pagesOf(tab)),
  caretAt: (doc, pos) => TextSelection.create(doc, pos),
  pickAt: (doc, pos) => NodeSelection.create(doc, pos),
  spanAt: (doc, from, to) => TextSelection.create(doc, from, to),
  mostCopied: MAX_CLIPBOARD_ELEMENTS,
  mostOnTab: MAX_ELEMENTS_PER_TAB,
});
