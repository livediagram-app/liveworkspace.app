'use client';
// C on a site tab (docs/specs/030-site/section-comments.md "On the canvas"), for an Editor and a Participant: with a
// section selected it opens the section's thread; with nothing selected it starts comment mode, which Escape (or C
// again) ends. Never while typing in a field or on a key a panel or dialog keeps, nor with a modifier held.
import { useEffect } from 'react';
import { siteEditorState, setSiteEditor } from '../site-editor-store';
import { commentKeyStep, panelOwnsKey, SITE_COMMENT_KEY } from '../site-keys';
import { useSectionThreads } from './useSectionThreads';

function typing(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
}

export function useSiteCommentKeys(on: boolean): void {
  const { open } = useSectionThreads();
  useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || typing(e.target) || typing(document.activeElement)) return;
      if (panelOwnsKey(e.target)) return;
      const s = siteEditorState();
      if (s.editing) return;
      if (e.key === 'Escape' && s.commenting) {
        setSiteEditor({ commenting: false });
      } else if (
        e.key.toLowerCase() === SITE_COMMENT_KEY &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.shiftKey
      ) {
        const step = commentKeyStep(s);
        if ('open' in step) open(step.open, { pageId: s.pageId ?? undefined });
        else setSiteEditor({ commenting: step.commenting, thread: null, menu: null });
      } else {
        return;
      }
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    // Capture: ahead of the canvas's own keys, where C would be a shape.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [on, open]);
}
