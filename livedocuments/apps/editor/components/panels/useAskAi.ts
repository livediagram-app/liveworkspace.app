'use client';

// Ask AI for the open document, in the footer's Tools (liveworkspace/docs/specs/020-ask/ask.md "In each app"): the tool
// is the platform's (@liveworkspace/ask); this says what the document's words are (every tab's elements, the ones Search
// reads, and a picture's description) and how to go to a source (its tab, the element selected).
import { useAskTool } from '@liveworkspace/ask/use-ask-tool';
import { useEditorContext } from '@/app/document/[id]/EditorContext';
import { ASK_PASSAGE_OPTIONS } from './ask-text';

const SUGGESTIONS = [
  'Summarise this document',
  'What are the key points?',
  'What is still to be decided?',
] as const;

export function useAskAi(itemId: string | null | undefined, accountId: string | null): void {
  const { tabs, loadAllTabs, setActiveId, setSelectedId } = useEditorContext();
  useAskTool({
    app: 'livedocuments',
    itemId: itemId ?? null,
    accountId,
    tabs,
    loadAllTabs,
    suggestions: SUGGESTIONS,
    options: ASK_PASSAGE_OPTIONS,
    open: (source) => {
      setActiveId(source.tabId);
      setSelectedId(source.elementId);
    },
  });
}
