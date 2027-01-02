// The site editor's key decisions, pure (docs/specs/004-interface-design/site-editor.md "Keyboard";
// docs/specs/050-connected-content/connected-content.md "Connect Content"): what Escape steps out of, and whether a key
// belongs to a panel rather than to the canvas. useSiteKeys listens on the window ahead of everything else, so
// without these a key pressed inside Connect Content would act on the section behind it: Escape cleared the
// section's selection and never reached the sheet, and Delete removed the section being connected.
import type { SiteEditorState } from './site-editor-store';

/** What Escape changes, in order: the section menu, the open Connect Content sheet, the open comment thread, comment
 *  mode, then Compare, then Style (a part back to its home, then closed), then a part of an item to its item, then a
 *  node to its section, then the
 *  selection. Null when there is nothing to step out of, so
 *  the key goes on to the rest of the editor. */
export function escapeStep(
  s: Pick<SiteEditorState, 'connectFor' | 'compare' | 'selection'> &
    Partial<Pick<SiteEditorState, 'thread' | 'commenting' | 'menu' | 'panel' | 'styleView'>>,
  /** The item a selected node is inside, if any: Escape steps from a part to its item first. */
  itemOf?: (selection: { sectionId: string; nodeId?: string }) => string | null,
): Partial<SiteEditorState> | null {
  if (s.menu) return { menu: null };
  if (s.connectFor) return { panel: null, connectFor: null };
  if (s.thread) return { thread: null };
  if (s.commenting) return { commenting: false };
  if (s.compare) return { compare: null };
  // Style: a Fine Tune part back to Style's home, then Style closed (site-editor.md "Keyboard").
  if (s.panel === 'style' && s.styleView) return { styleView: null };
  if (s.panel === 'style') return { panel: null };
  if (s.selection?.nodeId) {
    const item = itemOf?.(s.selection) ?? null;
    if (item && item !== s.selection.nodeId)
      return { selection: { sectionId: s.selection.sectionId, nodeId: item } };
    return { selection: { sectionId: s.selection.sectionId } };
  }
  if (s.selection) return { selection: null };
  return null;
}

/** Whether a key pressed on `target` is a panel's or a dialog's own (a desktop panel, the phone drawer, a sheet):
 *  the canvas's keys leave it alone there. */
export function panelOwnsKey(target: EventTarget | null): boolean {
  if (typeof Element === 'undefined' || !(target instanceof Element)) return false;
  return target.closest('[data-floating-panel], [role="dialog"], [role="menu"]') !== null;
}

/** Whether `target` is a field or words being typed into: no canvas key acts there. */
export function typing(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
}

/** The comment key on a site tab, for an Editor and a Participant. */
export const SITE_COMMENT_KEY = 'c';

/** What C does on a site tab (docs/specs/030-site/section-comments.md "On the canvas"): with a section selected, open
 *  its thread; else turn comment mode on, or off again. */
export function commentKeyStep(
  s: Pick<SiteEditorState, 'selection' | 'commenting'>,
): { open: string } | { commenting: boolean } {
  if (s.selection && !s.commenting) return { open: s.selection.sectionId };
  return { commenting: !s.commenting };
}

/** The breakpoint a key shows (site-editor.md "Keyboard"): 1 Desktop, 2 Tablet, 3 Phone, with no modifier. */
export function frameForKey(
  e: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>,
) {
  if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return null;
  return e.key === '1' ? 'desktop' : e.key === '2' ? 'tablet' : e.key === '3' ? 'phone' : null;
}
