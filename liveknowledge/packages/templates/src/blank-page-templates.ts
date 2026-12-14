// The blanks (docs/specs/007-editor/start-diagramming.md "Groups"): Blank Tab and Blank Knowledgebase, each a tab
// that opens on one empty page to write on, made the way the first page's What Is This Page For? makes an article
// (withPageKindChosen on an unchosen page). Pure: merged in by templateCanvasOverrides, so every application path
// (the picker, /new, the MCP worker) lands it.
import {
  newKnowledgebasePageContent,
  pagesOf,
  withPageBackgroundsFollowingTheme,
  withPageKindChosen,
  type Tab,
  type ThemeDefinition,
} from '@liveknowledge/document';
import { TEMPLATE_THEME } from './template-backgrounds';
import type { TemplateKind } from './templates';

// The blank article's flow id: the tab holds no other writing, so a fixed id cannot collide.
const BLANK_ARTICLE_FLOW = 'art-1';

/** The tab data of a blank (its one page, and its empty writing), or undefined for any other template. */
export function blankPageTemplateOverrides(kind: TemplateKind): Partial<Tab> | undefined {
  // liveknowledge's Blank Page, made by name (an agent's add_tab, a `/new?blank` link): a page to write on, as every
  // page of a knowledgebase is (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "The continuous page").
  if (kind === 'blank') return newKnowledgebasePageContent();
  if (kind !== 'blank-article') return undefined;
  // The page a new Pages tab starts on, never chosen.
  const unchosen = { elements: [], pages: pagesOf(undefined) };
  const chosen = withPageKindChosen(
    unchosen,
    unchosen.pages[0]!.id,
    'article',
    BLANK_ARTICLE_FLOW,
  )!;
  // An article page's writing (an empty Title and paragraph) comes with it.
  const { articles } = chosen as Partial<Tab>;
  return { pages: chosen.pages, ...(articles ? { articles } : {}) };
}

/** A template's pages on the theme it lands in: carried from the theme its backgrounds were written in
 *  (TEMPLATE_THEME) to this one, as a theme change carries them (docs/specs/008-canvas/canvas-and-palette.md
 *  "Templates on pages"), its content re-inked. */
export function withBlankPageThemed<T extends Partial<Pick<Tab, 'pages'>> & Pick<Tab, 'elements'>>(
  tab: T,
  theme: ThemeDefinition,
): T {
  return withPageBackgroundsFollowingTheme(tab, TEMPLATE_THEME, theme);
}
