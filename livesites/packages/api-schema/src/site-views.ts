// Design views (docs/specs/024-agents/site-views.md): the view names, the query the api's two
// doors take, and every view's JSON form, shared by the api, the MCP, the CLI and
// `@livesites/site-views` (docs/specs/024-agents/blueprints/site-views.md, VW49).
import type { TabKind } from '@livesites/design';

// Every view the api serves. The site view (docs/specs/024-agents/site-for-agents.md "The site view") is made by the
// agents' doors from the plain tab, so no api door serves it.
export const VIEW_NAMES = ['overview', 'comments'] as const;
export type ViewName = (typeof VIEW_NAMES)[number];

// What each api door serves.
export const SITE_VIEW_NAMES = ['overview'] as const satisfies readonly ViewName[];
export const TAB_VIEW_NAMES = ['comments'] as const satisfies readonly ViewName[];
export type SiteItemViewName = (typeof SITE_VIEW_NAMES)[number];
export type TabViewName = (typeof TAB_VIEW_NAMES)[number];

// The views of a tab's drawn elements, gone with the canvas that drew them: a caller that still asks one is told so
// (ELEMENT_VIEW_WORDS) rather than that the name is unknown.
const ELEMENT_VIEW_NAMES = [
  'outline',
  'graph',
  'layout',
  'show',
  'find',
  'diff',
  'lint',
  'pages',
  'components',
] as const;
export const ELEMENT_VIEW_WORDS =
  'A livesites site is made of pages and sections, so it has no views of drawn elements; read it with read_site view "site".';

export function isElementViewName(value: unknown): boolean {
  return ELEMENT_VIEW_NAMES.some((name) => name === value);
}

// The front door a view is read through; it chooses the elision command's syntax (VW54, VW57).
export const VIEW_DOORS = ['cli', 'mcp'] as const;
export type ViewDoor = (typeof VIEW_DOORS)[number];

// The query parameters of both doors (VW42).
export const VIEW_QUERY = {
  view: 'view',
  json: 'json',
  budget: 'budget',
  all: 'all',
  door: 'door',
} as const;
export type ViewQueryParameter = keyof typeof VIEW_QUERY;

// The parameters each api-served view takes; anything else is `invalid_value` (VW43).
const COMMON_PARAMETERS = [
  'view',
  'json',
  'budget',
  'door',
] as const satisfies readonly ViewQueryParameter[];
export const VIEW_PARAMETERS: Readonly<Record<ViewName, readonly ViewQueryParameter[]>> = {
  overview: COMMON_PARAMETERS,
  comments: [...COMMON_PARAMETERS, 'all'],
};

// The bounds the api holds view queries to (VW53).
export const VIEW_BUDGET_MAX = 1_000_000;

export const UNKNOWN_VIEW_ERROR = 'unknown_view';
export const INVALID_VIEW_VALUE_ERROR = 'invalid_value';

// ---------------------------------------------------------------------
// JSON forms (`json=1`): the same model as the text, strings uncut (VW46)
// ---------------------------------------------------------------------

export type ViewHeader = {
  view: ViewName;
  tab: { id: string; ref: string; name: string; kind: TabKind };
  // The site the tab holds, by its pages and sections; absent on a tab with none.
  site?: { pages: number; sections: number };
  // The drawn elements the tab still stores from before livesites dropped its canvas; section thread hosts apart.
  elements: number;
  threads: { open: number; total: number };
  rev: number | null;
};

export type Elision = {
  omitted: { noun: string; count: number }[];
  arguments: Record<string, string | number | boolean>;
  command: string;
} | null;

export type CommentsView = {
  header: ViewHeader;
  threads: {
    ref: string;
    kind: string;
    label: string | null;
    resolved: boolean;
    comments: { authorName: string; createdAt: number; text: string }[];
  }[];
  elision: Elision;
};

export type OverviewTab = { outOfScope: true; ref: string } | (ViewHeader & { outOfScope: false });

export type OverviewView = {
  site: { id: string; name: string; savedAt: number; tabs: number };
  tabs: OverviewTab[];
  elision: Elision;
};

export function isSiteItemViewName(value: string): value is SiteItemViewName {
  return SITE_VIEW_NAMES.some((name) => name === value);
}

export function isTabViewName(value: string): value is TabViewName {
  return TAB_VIEW_NAMES.some((name) => name === value);
}

export function isViewDoor(value: string): value is ViewDoor {
  return VIEW_DOORS.some((door) => door === value);
}
