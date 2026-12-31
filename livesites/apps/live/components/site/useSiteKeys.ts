'use client';
// The site editor's keys (docs/specs/004-interface-design/site-editor.md "Keyboard"): Escape steps out (words, then a
// node to its section, then nothing selected, and ends Compare); Enter types into the selected words; Delete removes
// the selected section; Alt+Up and Alt+Down move it; Mod+D duplicates it (with an item or a part of one selected these
// act on the item: Alt and an arrow moves it, Mod+D duplicates it, Delete removes the item itself); Shift+S shuffles
// the look; Mod+C on selected words copies them and Mod+V puts the clipboard's text in their place; 1, 2 and 3 show
// Desktop, Tablet and Phone (useSiteViewKeys, every role's). Never while
// typing in a field, and never on a key pressed inside a panel or a sheet, save Escape, which closes Connect Content
// first (site-keys.ts).
import { useEffect } from 'react';
import { siteEditorState, setSiteEditor } from './site-editor-store';
import { escapeStep, frameForKey, panelOwnsKey, typing } from './site-keys';
import { switchFrame } from './site-frame';
import { useSectionActions } from './useSectionActions';
import { useShuffle } from './useShuffle';
import { useSite } from './useSite';
import { escapeTarget, selectedItem } from './items/selected-item';
import { useItemActions } from './items/useItemActions';
import { pasteWords, selectedWords } from './paste-words';

/** The keys that act on a selected item: Delete, Mod+D, and Alt with an arrow. */
function itemKey(e: KeyboardEvent, mod: boolean): boolean {
  if (e.key === 'Delete' || e.key === 'Backspace') return true;
  if (mod && !e.altKey && e.key.toLowerCase() === 'd') return true;
  return e.altKey && !mod && /^Arrow(Up|Down|Left|Right)$/.test(e.key);
}

export function useSiteKeys(on: boolean): void {
  const actions = useSectionActions();
  const shuffle = useShuffle();
  const { site, canEdit, commit } = useSite();
  const items = useItemActions();
  useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || typing(e.target) || typing(document.activeElement)) return;
      const s = siteEditorState();
      if (s.editing) return;
      const sel = s.selection;
      const mod = e.metaKey || e.ctrlKey;
      const item = selectedItem(site, sel);
      if (e.key === 'Escape') {
        // Inside a panel, Escape is the panel's own unless it is Connect Content or Style, which it steps out of.
        if (panelOwnsKey(e.target) && !s.connectFor && s.panel !== 'style') return;
        // A list or sheet opened from Style (a font's) takes its own Escape: the part it came from stays.
        const over = e.target instanceof Element ? e.target : null;
        if (s.panel === 'style' && over?.closest('[data-responsive-popover], [aria-modal="true"]'))
          return;
        const step = escapeStep(s, (sel) => escapeTarget(selectedItem(site, sel)));
        if (!step) return;
        setSiteEditor(step);
      } else if (panelOwnsKey(e.target)) {
        return;
      } else if (e.key === 'S' && e.shiftKey && !mod && !e.altKey) {
        shuffle();
      } else if (!sel) {
        return;
      } else if (item && canEdit && itemKey(e, mod)) {
        // An item, or a part of one: these act on the item (site-editor.md "Items in a section").
        const { section, group, id, index } = item;
        if (e.key === 'Delete' || e.key === 'Backspace') {
          if (!item.whole) return;
          items.remove(section.id, id, group);
        } else if (mod) {
          if (item.ids.length >= item.limits.max) return;
          items.duplicate(section.id, id, group);
        } else {
          const earlier = e.key === 'ArrowUp' || e.key === 'ArrowLeft';
          const to = index + (earlier ? -1 : 1);
          if (to < 0 || to >= item.ids.length) return;
          items.move(section.id, id, to);
        }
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
    // Paste onto selected words (paste-words.ts): the paste event carries the clipboard without asking for it.
    const onPaste = (e: ClipboardEvent) => {
      if (e.defaultPrevented || !site || !canEdit) return;
      if (typing(e.target) || typing(document.activeElement) || panelOwnsKey(e.target)) return;
      const s = siteEditorState();
      if (s.editing) return;
      const raw = e.clipboardData?.getData('text/plain') ?? '';
      if (!pasteWords(site, s.selection, raw)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      commit((current) => pasteWords(current, s.selection, raw) ?? current);
    };
    // Copy selected words, for every role: copying changes nothing. A selection of the page's own text (dragged
    // across words) is the browser's to copy.
    const onCopy = (e: ClipboardEvent) => {
      if (e.defaultPrevented || !site || !e.clipboardData) return;
      if (typing(e.target) || typing(document.activeElement) || panelOwnsKey(e.target)) return;
      const s = siteEditorState();
      if (s.editing) return;
      const picked = window.getSelection();
      if (picked && !picked.isCollapsed && picked.toString().trim()) return;
      const words = selectedWords(site, s.selection);
      if (!words) return;
      e.clipboardData.setData('text/plain', words);
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    // Capture: ahead of the canvas's own keys, which act on elements a site tab has none of.
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('paste', onPaste, true);
    window.addEventListener('copy', onCopy, true);
    return () => {
      window.removeEventListener('copy', onCopy, true);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('paste', onPaste, true);
    };
  }, [on, actions, items, shuffle, site, canEdit, commit]);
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
