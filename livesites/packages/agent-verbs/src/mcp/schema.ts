// The tools' zod input shapes (docs/specs/015-api/mcp-server.md §4). They state facts about the tools, never rules for
// the caller (§4.15).
import { z } from 'zod';
import { BREAKPOINTS } from '@livesites/design/site';
import { SITE_DESCRIBE_MAX } from '@livesites/templates/site/describe';
import { themeIdSchema } from '@liveworkspace/agent-verbs/mcp/theme-id';
import { findArchived, findArchivedIn } from './archive-tools';
import { TAB_VIEW_NAMES, VIEW_BUDGET_MAX } from '@livesites/api-schema';
import {
  FINISHES,
  FONTS,
  type Finish,
  NAME_MAX_LENGTH,
  THEMES,
  truncateName,
} from '@livesites/design';

const themeIds = THEMES.map((t) => t.id).join(', ');

// Template ids are validated at runtime (siteStartOf, @livesites/templates/site) rather than a z.enum, so a new site
// template is one catalogue entry with no schema churn; list_templates is the discovery surface.
const templateField = z
  .string()
  .optional()
  .describe(
    'What the site starts from: a site template\u2019s id from list_templates ("bakery", "saas", "architect", "event", ' +
      '"journal", "personal", or "blank" for the Blank Site), or an older wireframe template kind as an alias for the ' +
      'site template closest to it ("wireframe-blog" makes "journal"). Without one the tab has no site yet, and ' +
      'change_site start begins it.',
  );

const themeId = themeIdSchema(THEMES);

const themeField = themeId
  .optional()
  .describe(
    `The tab's preset theme id. One of: ${themeIds}. Defaults to "brand". The site's own colours are its Theme ` +
      'Studio theme, which change_site sets.',
  );

const finishField = z
  .enum(FINISHES as unknown as [Finish, ...Finish[]])
  .optional()
  .describe(
    'How the tab is drawn (docs/specs/008-canvas/finish.md): "flexible" (the default), "professional" ' +
      '(crisp corners, thin lines, no shadows), "sketch" (hand-drawn pencil lines, hatched fills, a ' +
      'handwriting font) or "marker" (bold felt-tip lines, coloured-in fills, marker lettering).',
  );

// Icon search (docs/specs/015-api/mcp-server.md §4.5a): the ids a site item's "icon" takes, found by what they show.
export const searchIconsShape = {
  query: z
    .string()
    .min(1)
    .max(60)
    .describe(
      'What the icon shows, in plain words ("database", "load balancer", "aws lambda", "jira").',
    ),
  limit: z.number().int().min(1).max(50).optional().describe('At most this many (default 20).'),
};

export const findSitesShape = {
  query: z
    .string()
    .optional()
    .describe(
      "Only sites whose name, or whose folder's name, contains each word of this text (any case).",
    ),
  limit: z.number().int().min(1).max(50).optional().describe('Max results (default 20).'),
  archived: findArchived,
  archivedIn: findArchivedIn,
};

// What read_site fits every view to unless told otherwise (docs/specs/024-agents/site-views.md
// "Budgets", VW45).
export const READ_SITE_DEFAULT_BUDGET = 8000;

// Longer than any page's title or route.
const REF_MAX_LENGTH = 256;

export const readSiteShape = {
  siteId: z.string().describe('The site id (from find_sites).'),
  tabId: z.string().optional().describe('Which tab to read; defaults to the first.'),
  view: z
    .enum(['site', ...TAB_VIEW_NAMES])
    .optional()
    .describe(
      'What to read. site (the default): its pages, routes, sections, header, footer, theme and publish state; with ' +
        'ref one page or section and its node ids. comments: its open comment threads in full.',
    ),
  budget: z
    .number()
    .int()
    .min(1)
    .max(VIEW_BUDGET_MAX)
    .optional()
    .describe(
      `Fit the view to about this many tokens (default ${READ_SITE_DEFAULT_BUDGET}); the last line says what was left out and how to see it.`,
    ),
  ref: z
    .string()
    .min(1)
    .max(REF_MAX_LENGTH)
    .optional()
    .describe('site: a page (id, route, place, title), a section id, header or footer.'),
  all: z.boolean().optional().describe('comments: include resolved threads.'),
  format: z
    .enum(['view', 'json'])
    .optional()
    .describe(
      "view (default) returns the text view; json returns the tab's stored elements: the hosts of its section comment " +
        'threads, and any drawn before a site was made of sections.',
    ),
  image: z
    .boolean()
    .optional()
    .describe(
      'Also attach a PNG of the page as visitors see it (about a thousand tokens): the home page, or the page or section ref or page names.',
    ),
  page: z
    .union([z.string(), z.number().int().min(1)])
    .optional()
    .describe('With image: the page to draw (its id, route, place 1 first, or title).'),
  breakpoint: z
    .enum(BREAKPOINTS)
    .optional()
    .describe('With image: the width drawn; desktop by default.'),
};

// A site or tab name (docs/specs/006-site/name-length.md). Shortened with
// the same truncateName the api worker applies, so the name a tool reports back
// is the one stored; the cap is stated for the model in the description.
const nameField = (what: string, schema: z.ZodString = z.string()) =>
  schema
    .describe(
      `${what} Keep it short: at most ${NAME_MAX_LENGTH} characters. A longer name is ` +
        'shortened at a word boundary with an ellipsis.',
    )
    .transform(truncateName);

export const createSiteTab = z.object({
  name: nameField(
    'Name of the tab. Optional: the template\u2019s own first page names it, otherwise "Tab n".',
  ).optional(),
  template: templateField,
  theme: themeId
    .optional()
    .describe('This tab’s theme, one of the theme ids above; the site’s theme when left out.'),
});

export const createSiteShape = {
  name: nameField('Name for the new site.'),
  // `tabs` is preferred; `tab` is accepted as an alias for a single tab so a
  // client with a stale cached schema (or one that just sends `tab`) still works:
  // provide one or the other.
  tabs: z
    .array(createSiteTab)
    .min(1)
    .max(1)
    .optional()
    .describe(
      'The site\u2019s one tab, which holds its pages (a site has one tab; change_site adds pages to it).',
    ),
  // The alias is checked against the tab shape by the tool, not listed here a second time: a definition twice its size
  // is one a client's tool search ranks out of sight.
  tab: z
    .unknown()
    .optional()
    .describe('A single tab, shaped as one item of "tabs"; accepted as an alias for tabs: [tab].'),
  site: z
    .object({
      template: z
        .string()
        .optional()
        .describe('A site template id (change_site start lists them).'),
      blank: z.literal(true).optional().describe('An empty site.'),
      describe: z
        .string()
        .max(SITE_DESCRIBE_MAX)
        .optional()
        .describe('What the site is for; AI drafts it.'),
    })
    .optional()
    .describe(
      'Make a website (Start a Site) instead of tabs: one tab holding the site, read with read_site and changed with change_site.',
    ),
  theme: themeField,
  finish: finishField,
  // Making a site is a use (docs/specs/015-api/mcp-server.md §4.3).
  markUsed: z
    .boolean()
    .optional()
    .describe(
      "Whether this site joins the user's Most Used and Recent on Home (their most used and recent sites) " +
        'at once. Default true. Pass false when making many sites in one go, so a batch ' +
        "never pushes the user's own work out of reach.",
    ),
};

export const shareSiteShape = {
  siteId: z.string().describe('The site to share (from find_sites / read_site).'),
  role: z
    .enum(['view', 'participate', 'edit'])
    .optional()
    .describe(
      'What the link grants. "participate" (default): recipients comment and react, ' +
        'but cannot change it; right for feedback on a site. "view": they only look, ' +
        'with no comments. "edit": they can change anything. No sign-in is needed to open any unless requireSignIn or domains says so.',
    ),
  expiry: z
    .enum(['never', 'week', 'month', 'sixMonths'])
    .optional()
    .describe('When the link stops working. Defaults to "never" (until revoked).'),
  requireSignIn: z
    .boolean()
    .optional()
    .describe(
      'Only people signed in to a liveworkspace account can open the site\u2019s links: no guests. One ' +
        'setting for every link to the site, as in the Share dialog. Omitted: left as it is.',
    ),
  domains: z
    .array(z.string().max(253))
    .max(20)
    .optional()
    .describe(
      'Only accounts with a verified email at these domains (such as "acme.com") can open the ' +
        'site\u2019s links; implies requireSignIn. One setting for every link. An empty list removes ' +
        'the domains. Omitted: left as it is.',
    ),
};

export const deleteSiteShape = {
  siteId: z.string().describe('The site to delete (from find_sites / read_site).'),
};

// The Trash (docs/specs/013-workspace/trash.md): restore one site by id.
export const restoreSiteShape = {
  siteId: z.string().describe('The site to restore (from list_trash).'),
};

// Listing the Trash takes no arguments: it is everything the user may restore.
export const listTrashShape = {};

export const renameSiteShape = {
  siteId: z.string().describe('The site to rename (from find_sites / read_site).'),
  name: nameField('The new name.', z.string().min(1)),
};

// Restyling tabs that exist (docs/specs/015-api/mcp-server.md §4.9g): each id checked as create_site's theme is, so
// a typo is refused naming the ids there are rather than landing as the default.
const fontIds = FONTS.map((f) => f.id).join(', ');
export const styleSiteShape = {
  siteId: z.string().describe('The site to restyle.'),
  tabId: z.string().optional().describe('Restyle this tab only; omit for every tab.'),
  theme: themeId.optional().describe('A theme id, as create_site takes.'),
  finish: z
    .enum(FINISHES as unknown as [Finish, ...Finish[]])
    .optional()
    .describe('How the tab is drawn.'),
  font: z
    .string()
    .refine((id) => FONTS.some((f) => f.id === id), {
      message: `Unknown font. One of: ${fontIds}.`,
    })
    .optional()
    .describe(`The tab's font: ${fontIds}.`),
};
