import { titleCase } from '@livesite/api-schema';
import { UNTITLED_DESIGN_NAME, isUntitledDesignName } from './legacy-untitled';

// The Pages templates (docs/specs/008-canvas/canvas-and-palette.md "Templates"): every template opens in Pages,
// on pages of its own.
export type TemplateKind =
  // Blank Tab: an empty tab, made by name (an agent's add_tab, a `/new?blank` link); in no category.
  | 'blank'
  // The blanks of a device (docs/specs/007-editor/start-diagramming.md "Recommended and groups"): one empty wireframe
  // page in its device (blank-page-templates.ts), so it never asks what it is for. Desktop first, as a site is
  // designed, then the smaller screens it also answers on.
  | 'blank-wireframe-browser'
  | 'blank-wireframe-laptop'
  | 'blank-wireframe-tablet'
  | 'blank-wireframe-phone'
  // Site templates (docs/specs/007-editor/wireframe-pages.md "Templates"): a site's pages as wireframe pages in a
  // browser, each a wireframe layout in the site's own words, linked so the site clicks through as it opens.
  | 'wireframe-website'
  | 'wireframe-launch-site'
  | 'wireframe-company-site'
  | 'wireframe-online-store'
  | 'wireframe-portfolio'
  | 'wireframe-event-site'
  | 'wireframe-blog';

export type TemplateDescriptor = {
  kind: TemplateKind;
  title: string;
  description: string;
  // Catalogue metadata only: nothing gates on it. The picker browses by category
  // (docs/specs/008-canvas/canvas-and-palette.md), so every template is reachable and this flag decides nothing about
  // what a user sees.
  extra?: boolean;
  // True for templates that never appear in listings (the picker's browse grids + search, the MCP list_templates
  // catalogue) but stay buildable via buildTemplate, for a dedicated entry point that names the kind directly.
  // NO template sets it today; the listing paths still filter on it, so the next such entry point is a one-word
  // change rather than a new concept.
  hidden?: boolean;
};

export const TEMPLATES: TemplateDescriptor[] = [
  {
    kind: 'blank',
    title: 'Blank Tab',
    description: 'An empty tab: one page that asks what it is for.',
  },
  {
    kind: 'blank-wireframe-browser',
    title: 'Blank Desktop Page',
    description: 'One empty browser window to lay out a page of your site on.',
    extra: true,
  },
  {
    kind: 'blank-wireframe-laptop',
    title: 'Blank Laptop Page',
    description: 'One empty laptop screen to lay out a page of your site on.',
    extra: true,
  },
  {
    kind: 'blank-wireframe-tablet',
    title: 'Blank Tablet Page',
    description: 'One empty iPad screen to lay out how a page reads on a tablet.',
    extra: true,
  },
  {
    kind: 'blank-wireframe-phone',
    title: 'Blank Phone Page',
    description: 'One empty iPhone screen to lay out how a page reads on a phone.',
    extra: true,
  },
  {
    kind: 'wireframe-website',
    title: 'Product Site',
    description: 'Three pages of a product site: a landing page, pricing and sign in.',
    extra: true,
  },
  {
    kind: 'wireframe-launch-site',
    title: 'Launch Site',
    description:
      'Five pages of a product launch, linked to click through: the landing page, pricing, sign up, a code to verify and the first screen.',
    extra: true,
  },
  {
    kind: 'wireframe-company-site',
    title: 'Company Site',
    description: 'Four pages of a company site: home, the team, help pages and contact.',
    extra: true,
  },
  {
    kind: 'wireframe-online-store',
    title: 'Online Store',
    description: 'Four pages of an online store: the shop, a product, the cart and checkout.',
    extra: true,
  },
  {
    kind: 'wireframe-portfolio',
    title: 'Portfolio',
    description: 'Four pages of a studio portfolio: home, the work, a case study and contact.',
    extra: true,
  },
  {
    kind: 'wireframe-event-site',
    title: 'Event Site',
    description:
      'Four pages of a conference, linked to click through: the event, its speakers, tickets and registering.',
    extra: true,
  },
  {
    kind: 'wireframe-blog',
    title: 'Blog',
    description: 'Three pages of a blog: the latest posts, an article and a contact page.',
    extra: true,
  },
];

// True when `value` names a template in the catalogue. The guard for a kind
// that arrives as a plain string from outside the type system: the MCP
// `template` argument, the `/new?template=<kind>` query (docs/specs/007-editor/new-design-route.md).
export function isTemplateKind(value: unknown): value is TemplateKind {
  return typeof value === 'string' && TEMPLATES.some((t) => t.kind === value);
}

// Templates retired for a better one, by their old kind: a link, an agent or a seed naming one makes
// its replacement. The diagram-mode device wireframes became wireframe pages in their devices
// (docs/specs/007-editor/wireframe-pages.md "Templates").
const RETIRED_TEMPLATE_KINDS: Readonly<Record<string, TemplateKind>> = {
  'browser-wireframe': 'wireframe-website',
  // Blank Illustration was one empty page that asks what it is for: Blank Tab, the tab the start's × leaves
  // (docs/specs/007-editor/start-diagramming.md "Recommended and groups").
  'blank-illustration': 'blank',
};

/** The template a kind names: itself, a retired kind's replacement, else null. For a kind that
 *  arrives as a plain string from outside (a link, an agent, a seed). */
export function templateKindOf(value: unknown): TemplateKind | null {
  if (isTemplateKind(value)) return value;
  return typeof value === 'string' && Object.hasOwn(RETIRED_TEMPLATE_KINDS, value)
    ? RETIRED_TEMPLATE_KINDS[value]!
    : null;
}

// The editor URL that creates this template without the wizard and opens it
// (docs/specs/007-editor/new-design-route.md): what an outside surface links to, such as the marketing site's
// template gallery (docs/specs/019-marketing/marketing-site.md). The route is the editor's; the builder lives
// here so every caller spells the query the same way `isTemplateKind` reads.
export function templateCreateHref(kind: TemplateKind): string {
  return `/new?template=${encodeURIComponent(kind)}`;
}

// Default name for a freshly-created site: "Untitled <Template Title>" in
// title case so a templated site is recognisable in the Explorer (e.g.
// "Untitled Portfolio"), while a blank one (or no template) keeps the plain
// "Untitled design" (UNTITLED_DESIGN_NAME, legacy-untitled.ts).

export function untitledNameForTemplate(kind: TemplateKind | null): string {
  if (!kind || kind === 'blank') return UNTITLED_DESIGN_NAME;
  // A blank names what it makes ("Untitled Desktop Page"), not the card ("Blank Desktop Page").
  const title = TEMPLATES.find((t) => t.kind === kind)?.title.replace(/^Blank /, '');
  return title ? `Untitled ${titleCase(title)}` : UNTITLED_DESIGN_NAME;
}

// Every name a design is given before anyone names it: each template's untitled name, plus "Untitled design" and
// its legacy spelling, and the names retired templates gave (a design made from one is still unnamed). Built once,
// at first use.
let DEFAULT_NAMES: ReadonlySet<string> | null = null;
const RETIRED_UNTITLED_NAMES: readonly string[] = ['Untitled Illustration'];

/**
 * Whether a design still has a default name (docs/specs/007-editor/new-design-route.md "What `/new` makes"), so a
 * template picked on its first tab may name it after itself. A name someone gave it is never default.
 */
export function isDefaultDesignName(name: string): boolean {
  DEFAULT_NAMES ??= new Set([
    ...TEMPLATES.map((t) => untitledNameForTemplate(t.kind)),
    ...RETIRED_UNTITLED_NAMES,
  ]);
  return isUntitledDesignName(name) || DEFAULT_NAMES.has(name);
}
