'use client';
// The site editor's keys (docs/specs/004-interface-design/site-editor.md "Keyboard"): Escape steps out (words, then a
// node to its section, then nothing selected, and ends Compare); Enter types into the selected words; Delete removes
// the selected section; Alt+Up and Alt+Down move it; Mod+D duplicates it; Shift+S shuffles the look; 1, 2 and 3 show
// Desktop, Tablet and Phone (useSiteViewKeys, every role's). Never while
// typing in a field, and never on a key pressed inside a panel or a sheet, save Escape, which closes Connect Content
// first (site-keys.ts).
import { useEffect } from 'react';
import { siteEditorState, setSiteEditor } from './site-editor-store';
import { escapeStep, frameForKey, panelOwnsKey } from './site-keys';
import { switchFrame } from './site-frame';
import { useSectionActions } from './useSectionActions';
import { useShuffle } from './useShuffle';
import { useSite } from './useSite';

function typing(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
}

export function useSiteKeys(on: boolean): void {
  const actions = useSectionActions();
  const shuffle = useShuffle();
  const { site } = useSite();
  useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || typing(e.target) || typing(document.activeElement)) return;
      const s = siteEditorState();
      if (s.editing) return;
      const sel = s.selection;
      const mod = e.metaKey || e.ctrlKey;
      if (e.key === 'Escape') {
        // Inside a panel, Escape is the panel's own unless it is Connect Content or Style, which it steps out of.
        if (panelOwnsKey(e.target) && !s.connectFor && s.panel !== 'style') return;
        const step = escapeStep(s);
        if (!step) return;
        setSiteEditor(step);
      } else if (panelOwnsKey(e.target)) {
        return;
      } else if (e.key === 'S' && e.shiftKey && !mod && !e.altKey) {
        shuffle();
      } else if (!sel) {
        return;
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && !sel.nodeId) {
        actions.remove(sel.sectionId);
      } else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        actions.move(sel.sectionId, e.key === 'ArrowUp' ? -1 : 1);
      } else if (mod && e.key.toLowerCase() === 'd') {
        actions.duplicate(sel.sectionId);
      } else if (e.key === 'Enter' && sel.nodeId && site) {
        setSiteEditor({ editing: { sectionId: sel.sectionId, nodeId: sel.nodeId } });
      } else {
        return;
      }
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    // Capture: ahead of the canvas's own keys, which act on elements a site tab has none of.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [on, actions, shuffle, site]);
}

/** 1, 2 and 3 show Desktop, Tablet and Phone, for every role: they move the view and change nothing on the site. */
export function useSiteViewKeys(on: boolean): void {
  useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || typing(e.target) || typing(document.activeElement))
        return;
      if (siteEditorState().editing) return;
      const frame = frameForKey(e);
      if (!frame) return;
      switchFrame(frame);
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [on]);
}
