'use client';

// The open knowledgebase's style, for anything drawn inside the editor's chrome store (the writing, the element
// layer, the dialog): the knowledgebase's id read as one slice, then the style from its store, so a keystroke or a
// scroll renders nothing here. Rendered on its own (a test, a preview) there is no knowledgebase, and the default
// style stands.
import { useContext, useSyncExternalStore } from 'react';
import type { KnowledgeStyle } from '@liveknowledge/document';
import { EditorChromeContext } from '@/app/document/[id]/EditorContext';
import { useKnowledgeStyle } from '@/lib/knowledge-style/knowledge-style-store';
import { welcomeName } from '@/lib/knowledge-welcome/welcome-words';

const noSubscribe = () => () => {};

export function useOpenKnowledgeId(): string | null {
  const store = useContext(EditorChromeContext);
  return useSyncExternalStore(
    store?.subscribe ?? noSubscribe,
    () => store?.get().documentId ?? null,
    () => null,
  );
}

export function useOpenKnowledgeStyle(): KnowledgeStyle {
  return useKnowledgeStyle(useOpenKnowledgeId());
}

// The open knowledgebase's name as a look's card titles its page: "Your Knowledgebase" while it is untitled or
// rendered on its own (page-surface.md "Looks", welcome-wizard.md "Step 1, Theme").
export function useOpenKnowledgeName(): string {
  const store = useContext(EditorChromeContext);
  const name = useSyncExternalStore(
    store?.subscribe ?? noSubscribe,
    () => store?.get().documentName ?? null,
    () => null,
  );
  return welcomeName(name);
}
