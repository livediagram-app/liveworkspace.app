// The site verbs (docs/specs/024-agents/site-for-agents.md "The front doors"): `site outline` (the site view),
// `site layouts` (list_site_layouts), `site change` (change_site), `site start` (change_site's start) and `site publish` (publish_site), over the calls
// the MCP's tools share.
import { z } from 'zod';
import { SITE_DESCRIBE_MAX } from '@livesites/templates/site/describe';
import { SITE_CHANGES_MAX } from '@livesites/api-schema';
import { THEME_PRESETS } from '@livesites/design/site';
import { LAYOUT_KINDS, SITE_TEMPLATES, layoutsNamed } from '@livesites/templates/site';
import { defineVerb, VerbRefusal, type Verb } from '../define';
import { siteItemOf } from './shared';
import { changeRefusalText, changesFrom, siteAndTabOf } from './tab-changes';
import {
  changeSite,
  publishSite,
  readSite,
  type SiteChangeInput,
  type SiteDone,
} from '../site/site-calls';
import type { SiteRefused } from '../site/refused-by';
import { changeSiteShape, listSiteLayoutsOutput } from '../mcp/site-schema';
import { READ_SITE_DEFAULT_BUDGET } from '../mcp/schema';

const siteArg = z.string().describe('A name, id prefix or livesites URL');
const tabFlag = z.string().optional().describe('A tab name or id prefix; the first by default');

const OUTLINE_HINT = 'read the site with: livesites site outline <site>';
const CHANGES_HINT = 'see the changes with: livesites help site change';

// What --changes takes.
const CHANGES = {
  schema: changeSiteShape.changes,
  max: SITE_CHANGES_MAX,
  noun: 'site',
  hint: CHANGES_HINT,
};

const refusal = (r: SiteRefused, hint = OUTLINE_HINT) =>
  new VerbRefusal({
    status:
      r.code === 'tab_needed' || r.code === 'unknown_tab' || r.code.endsWith('_unknown')
        ? 404
        : r.code === 'not_allowed' || r.code === 'forbidden'
          ? 403
          : 400,
    code: r.code,
    message: changeRefusalText(r),
    hint,
  });

// The facts' names in `site layouts`, where they are not a word already.
const LAYOUT_WORDS: Readonly<Record<string, string>> = {
  itemsLeaveOut: 'items leave out',
  comesWith: 'comes with sample',
};

const doneOutput = z.object({
  tabId: z.string(),
  rev: z.number(),
  lines: z.array(z.string()),
  pages: z.array(
    z.object({
      place: z.number(),
      id: z.string(),
      route: z.string(),
      title: z.string(),
      sections: z.number(),
      home: z.literal(true).optional(),
    }),
  ),
  checks: z.array(z.string()),
});
const doneOf = (done: SiteDone): z.infer<typeof doneOutput> => ({
  tabId: done.tabId,
  rev: done.tab.rev,
  lines: done.lines,
  pages: done.pages,
  checks: done.checks,
});
const doneText = ({ lines, pages, checks }: z.infer<typeof doneOutput>) => [
  ...lines,
  ...pages.map((p) => `${p.place}  ${p.route}  ${p.title}  ${p.sections} sections  ${p.id}`),
  ...checks.map((c) => `! ${c}`),
];

export const siteOutline = defineVerb({
  id: 'site.outline',
  summary: 'The site view',
  description:
    'Prints the site view: each page with its route and sections (kind, layout and key words), the header and footer, the theme with its contrast check, connected sources and the publish state. --ref prints one page or section with its node ids, which site change set_node takes.',
  behaviour: 'read',
  input: z.object({
    site: siteArg,
    tab: tabFlag,
    ref: z
      .string()
      .optional()
      .describe('A page (id, route, place, title), a section id, header or footer'),
    budget: z.coerce.number().int().min(1).optional().describe('Fit it to about this many tokens'),
  }),
  output: z.object({ text: z.string() }),
  run: async (ctx, input) => {
    const at = await siteAndTabOf(ctx, input.site, input.tab);
    const read = await readSite(ctx.api, at.siteId, {
      ...(at.tabId ? { tabId: at.tabId } : {}),
      budget: input.budget ?? READ_SITE_DEFAULT_BUDGET,
      ...(input.ref !== undefined ? { ref: input.ref } : {}),
    });
    if (!read.ok) throw refusal(read);
    return { text: read.text };
  },
  text: ({ text }) => [text],
  cli: {
    positionals: ['site'],
    examples: [
      'livesites site outline "Harbour & Hearth"',
      'livesites site outline 3f9c --ref /menu',
    ],
    prints: 'the site view',
  },
});

export const siteLayouts = defineVerb({
  id: 'site.layouts',
  summary: 'What a section layout holds',
  description: `Prints, for a section kind or one layout, what each layout is good for, the parts it draws and leaves out, how many items, its largest text, picture shape and background, and the sample parts it comes with, before site change adds one. Kinds: ${LAYOUT_KINDS.join(', ')}.`,
  behaviour: 'read',
  input: z.object({
    layout: z.string().min(1).max(60).describe('A section kind (features), or one layout'),
  }),
  output: z.object(listSiteLayoutsOutput),
  listKey: 'layouts',
  run: async (_ctx, { layout }) => {
    const found = layoutsNamed(layout);
    if ('unknown' in found)
      throw new VerbRefusal({
        status: 404,
        code: 'layout_unknown',
        message: found.unknown,
        hint: 'livesites site layouts hero',
      });
    return found;
  },
  text: ({ about, layouts }) => [
    about,
    ...layouts.flatMap(({ layout, goodFor, look, ...facts }) => [
      '',
      `${layout}  ${goodFor}`,
      `  ${look}`,
      ...Object.entries(facts).flatMap(([key, value]) =>
        value ? [`  ${LAYOUT_WORDS[key] ?? key}: ${value}`] : [],
      ),
    ]),
  ],
  quiet: ({ layouts }) => layouts.map((l) => l.layout),
  cli: {
    positionals: ['layout'],
    examples: ['livesites site layouts features', 'livesites site layouts hero.statement'],
    prints: 'each layout: what it is good for, then its facts, a line each',
  },
});

export const siteChange = defineVerb({
  id: 'site.change',
  summary: 'Change pages, sections, theme',
  description:
    'One edit to a site: --changes a JSON list of up to 50 changes as change_site takes them (add_page, add_section, fill_section, add_item, move_item, set_node, theme, connect and the rest), or --preset to apply a Theme Studio preset. E.g. [{"op":"add_page","title":"Menu","sections":[{"variant":"hero.split"}]}]',
  behaviour: 'destructive',
  input: z.object({
    site: siteArg,
    tab: tabFlag,
    changes: z.string().optional().describe('A JSON file, or - for stdin'),
    preset: z
      .string()
      .optional()
      .describe(`A theme preset: ${THEME_PRESETS.map((p) => p.id).join(', ')}`),
  }),
  output: doneOutput,
  run: async (ctx, input) => {
    if ((input.changes === undefined) === (input.preset === undefined))
      throw usage('give --changes or --preset');
    const changes: SiteChangeInput[] =
      input.changes !== undefined
        ? ((await changesFrom(ctx, input.changes, CHANGES)) as SiteChangeInput[])
        : [{ op: 'theme', preset: input.preset! }];
    const at = await siteAndTabOf(ctx, input.site, input.tab);
    const done = await changeSite(
      ctx.api,
      at.siteId,
      { ...(at.tabId ? { tabId: at.tabId } : {}), changes },
      'cli',
    );
    if (!done.ok) throw refusal(done, CHANGES_HINT);
    return doneOf(done);
  },
  text: doneText,
  quiet: ({ pages }) => pages.map((p) => p.id),
  cli: {
    positionals: ['site'],
    examples: [
      'livesites site change "Harbour & Hearth" --changes changes.json',
      'livesites site change 3f9c --preset night',
    ],
    prints: 'what each change did, then a line per page and any checks',
  },
});

export const siteStart = defineVerb({
  id: 'site.start',
  summary: 'Start a site on a tab',
  description:
    'Starts a site on a tab as Start a Site does: --template one of the site templates, --blank an empty site, or --describe what the site is for, which AI drafts. --replace replaces a site already there.',
  behaviour: 'write',
  input: z.object({
    site: siteArg,
    tab: tabFlag,
    template: z
      .string()
      .optional()
      .describe(
        `A site template's id, as list_templates lists them (${SITE_TEMPLATES.length} in all: bakery, plumber, yoga, wedding, charity, ...)`,
      ),
    blank: z.boolean().optional().describe('An empty site'),
    describe: z
      .string()
      .max(SITE_DESCRIBE_MAX)
      .optional()
      .describe('What the site is for, in words'),
    replace: z.boolean().optional().describe('Replace the site already on the tab'),
  }),
  output: doneOutput,
  run: async (ctx, input) => {
    const ways = [input.template !== undefined, input.blank === true, input.describe !== undefined];
    if (ways.filter(Boolean).length !== 1)
      throw usage('give one of --template, --blank or --describe');
    const start: SiteChangeInput = {
      op: 'start',
      ...(input.template !== undefined ? { template: input.template } : {}),
      ...(input.blank ? { blank: true } : {}),
      ...(input.describe !== undefined ? { describe: input.describe } : {}),
      ...(input.replace ? { replace: true } : {}),
    };
    const at = await siteAndTabOf(ctx, input.site, input.tab);
    const done = await changeSite(
      ctx.api,
      at.siteId,
      { ...(at.tabId ? { tabId: at.tabId } : {}), changes: [start] },
      'cli',
    );
    if (!done.ok) throw refusal(done);
    return doneOf(done);
  },
  text: doneText,
  quiet: ({ pages }) => pages.map((p) => p.id),
  cli: {
    positionals: ['site'],
    examples: [
      'livesites site start "New Site" --template bakery',
      'livesites site start 3f9c --describe "A pottery studio in Leeds with classes"',
    ],
    prints: 'the site started, then a line per page',
  },
});

export const sitePublish = defineVerb({
  id: 'site.publish',
  summary: 'Publish or unpublish',
  description:
    'Publishes the site to its address as the Publish panel does (signed in, an Editor of the site), or takes it down with --unpublish. The first publish takes --name for livesites.app/live/<name>.',
  behaviour: 'destructive',
  input: z.object({
    site: siteArg,
    name: z.string().optional().describe('The first publish: the address name'),
    unpublish: z.boolean().optional().describe('Take the site down'),
  }),
  output: z.object({
    state: z.string(),
    url: z.string().nullable(),
    changes: z.number().nullable(),
    warnings: z.array(z.string()),
  }),
  run: async (ctx, input) => {
    const siteItem = await siteItemOf(ctx, input.site);
    const done = await publishSite(ctx.api, siteItem.id, {
      ...(input.name ? { name: input.name } : {}),
      ...(input.unpublish ? { unpublish: true } : {}),
    });
    if (!done.ok) throw refusal(done);
    return { state: done.state, url: done.url, changes: done.changes, warnings: done.warnings };
  },
  text: ({ state, url, warnings }) => [
    `${state}${url ? `  ${url}` : ''}`,
    ...warnings.map((w) => `! ${w}`),
  ],
  quiet: ({ url }) => (url ? [url] : []),
  cli: {
    positionals: ['site'],
    examples: [
      'livesites site publish "Harbour & Hearth" --name harbour',
      'livesites site publish 3f9c --unpublish',
    ],
    prints: 'the publish state and the address',
  },
});

const usage = (message: string) =>
  new VerbRefusal({ status: 400, code: 'usage', message, hint: CHANGES_HINT });

export const siteModelVerbs: readonly Verb[] = [
  siteOutline,
  siteLayouts,
  siteChange,
  siteStart,
  sitePublish,
] as Verb[];
