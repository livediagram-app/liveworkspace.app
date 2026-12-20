// The site editor's key decisions, pure (docs/specs/004-interface-design/site-editor.md "Keyboard";
// docs/specs/050-connected-content/connected-content.md "Connect Content"): what Escape steps out of, and whether a key
// belongs to a panel rather than to the canvas. useSiteKeys listens on the window ahead of everything else, so
// without these a key pressed inside Connect Content would act on the section behind it: Escape cleared the
// section's selection and never reached the sheet, and Delete removed the section being connected.
import type { SiteEditorState } from './site-editor-store';

/** What Escape changes, in order: the open Connect Content sheet, then Compare, then a node to its section, then the
 *  selection. Null when there is nothing to step out of, so the key goes on to the rest of the editor. */
export function escapeStep(
  s: Pick<SiteEditorState, 'connectFor' | 'compare' | 'selection'>,
): Partial<SiteEditorState> | null {
  if (s.connectFor) return { panel: null, connectFor: null };
  if (s.compare) return { compare: null };
  if (s.selection?.nodeId) return { selection: { sectionId: s.selection.sectionId } };
  if (s.selection) return { selection: null };
  return null;
}

/** Whether a key pressed on `target` is a panel's or a dialog's own (a desktop panel, the phone drawer, a sheet):
 *  the canvas's keys leave it alone there. */
export function panelOwnsKey(target: EventTarget | null): boolean {
  if (typeof Element === 'undefined' || !(target instanceof Element)) return false;
  return target.closest('[data-floating-panel], [role="dialog"]') !== null;
}
