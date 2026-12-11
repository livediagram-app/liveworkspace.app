'use client';

// The open knowledgebase follows its address's page (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "Copy
// Link"): a `#t=<page>` that changes after the load (a page's address pasted into this tab, a plain link to it, Back
// and Forward over such addresses) opens that page, as a press on its row does. The load's own `#t=` pin is read by
// the editor's state; this only hears the changes after it.
import { useEffect } from 'react';
import { useEditorChromeStore } from '@/app/document/[id]/EditorContext';
import { selectPage } from './select-page';

/** The page an address's fragment names (`#t=<page>`, with or without other parameters), or null. */
export function pageOfHash(hash: string): string | null {
  const id = new URLSearchParams(hash.replace(/^#/, '')).get('t');
  return id ? id : null;
}

export function useFollowAddressPage(): void {
  const chrome = useEditorChromeStore();
  useEffect(() => {
    const follow = () => {
      const id = pageOfHash(window.location.hash);
      const editor = chrome.get();
      if (!id || id === editor.activeId || !editor.tabs.some((t) => t.id === id)) return;
      selectPage(editor, id);
    };
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, [chrome]);
}
