// The tab-level settings a template ships with (templateCanvasOverrides): its backdrop, pages and
// writing. Its own module, apart from the template catalogue in templates.ts: these read the template builders (a
// template's pages are built here), and the editor reads the catalogue (a template's title) on every load, which
// drew every builder into its first load while the two shared a module.
import type { BackgroundPattern, Tab } from '@liveknowledge/document';
import { articleTemplateOverrides } from './article-template';
import { workingBackwardsOverrides } from './template-working-backwards';
import { articleTemplateOverridesFor, isArticleTemplate } from './article-templates';
import { blankPageTemplateOverrides } from './blank-page-templates';
import type { TemplateKind } from './templates';

// The templates whose surround stays plain: the pages are the paper. Blank Tab keeps the theme's pattern.
const THEME_PATTERN: ReadonlySet<TemplateKind> = new Set<TemplateKind>(['blank']);
const PAGES_SURROUND: BackgroundPattern = 'blank';

// Tab-level overrides a specific template ships with, applied on top of whatever theme is selected: its surround,
// and its pages and writing, so every application path (the picker, /new, the MCP worker)
// lands them in one commit.
export function templateCanvasOverrides(kind: TemplateKind): Partial<Tab> {
  const overrides: Partial<Tab> = {};
  if (!THEME_PATTERN.has(kind)) overrides.backgroundPattern = PAGES_SURROUND;
  // The Article opens on its one article page (docs/specs/007-editor/article-pages.md).
  if (kind === 'article') Object.assign(overrides, articleTemplateOverrides());
  // Working Backwards is an article too: its PR/FAQ flows onto pages in the Report look (template-working-backwards.ts).
  if (kind === 'working-backwards') Object.assign(overrides, workingBackwardsOverrides());
  // The written templates are articles too, each in its own look (article-templates.ts).
  if (isArticleTemplate(kind)) Object.assign(overrides, articleTemplateOverridesFor(kind));
  // A blank opens on its one page to write on (blank-page-templates.ts).
  const blankPage = blankPageTemplateOverrides(kind);
  if (blankPage) Object.assign(overrides, blankPage);
  return overrides;
}
