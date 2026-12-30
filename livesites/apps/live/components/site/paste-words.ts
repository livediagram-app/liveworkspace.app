// Copy and paste on selected words (docs/specs/004-interface-design/site-editor.md "Keyboard"): with a node that holds words
// selected and nothing being typed, Mod+C copies its words and Mod+V puts the clipboard's plain text in place of its words, one change. Pure.
import {
  SITE_LIMITS,
  findNode,
  sectionRoot,
  setNodeProps,
  type Site,
} from '@livesites/design/site';

type Selection = { sectionId: string; nodeId?: string } | null;

/** The clipboard's text made fit for a node's words: line ends normalised, runs of blank lines folded, trimmed, cut
 *  to the words limit. Null when nothing is left. */
export function pastedWords(raw: string): string | null {
  const text = raw
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, SITE_LIMITS.textLength);
  return text ? text : null;
}

/** The selected node's words ("" when it holds none yet), or null when it is not a node that holds words. */
function wordsAt(site: Site, selection: Selection): string | null {
  const section = site.sections.find((s) => s.id === selection?.sectionId);
  if (!section || !selection?.nodeId) return null;
  const text = findNode(sectionRoot(site, section), selection.nodeId)?.props.text;
  return typeof text === 'string' ? text : null;
}

/** The site with the selected node's words replaced by `raw`, or null when the selection holds no words or nothing
 *  would change. Words are the page's at every size: they go to the base, never to an override. */
export function pasteWords(site: Site, selection: Selection, raw: string): Site | null {
  if (!selection?.nodeId) return null;
  const words = wordsAt(site, selection);
  const text = pastedWords(raw);
  if (words === null || text === null || text === words) return null;
  return setNodeProps(site, selection.sectionId, selection.nodeId, 'desktop', { text });
}

/** The selected node's words, for Mod+C; null when the selection holds no words. */
export const selectedWords = (site: Site, selection: Selection): string | null =>
  wordsAt(site, selection) || null;
