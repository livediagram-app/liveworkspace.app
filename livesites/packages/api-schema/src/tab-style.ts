// A tab's style as an agent sets it (docs/specs/015-api/mcp-server.md §4.9g): style_site and `tab style` send it to
// `POST /api/sites/:id/tabs/:tabId/pages` as one `tab_style` change. The route kept its path and its `pages` list from
// when it also drew the pages of a wireframe, so a published CLI still restyles; it takes nothing else now.
import type { Finish } from '@livesites/design';

/** At least one of the three: a built-in theme's id, how the tab is drawn, its font's id. */
export type TabStyleChange = { op: 'tab_style'; theme?: string; finish?: Finish; font?: string };

/** The most changes one call takes. */
export const TAB_STYLE_CHANGES_MAX = 50;

export type TabStyleRequest = { pages: TabStyleChange[] };

export type TabStyleAnswer = {
  tab: { id: string; rev: number };
  lines: string[];
  // The changeset that recorded the recoloured elements; null when no element changed.
  changesetId: string | null;
};

type TabStyleRefusalCode = 'invalid_body' | 'invalid_value' | 'tab_locked' | 'elements_retired';

// A refusal: its code, what to do about it, and the 0-based index of the change it stopped at.
export type TabStyleRefusal = { code: TabStyleRefusalCode; message: string; change?: number };
