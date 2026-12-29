// The Pages verbs (docs/specs/024-agents/pages-for-agents.md "The front doors"): `page ls` (the pages
// view) and `page set` (change_pages), over the call the MCP's change_pages shares. Pages are named by id,
// place or name.
import { z } from 'zod';
import { PAGE_CHANGES_MAX, type PageChange } from '@livesites/api-schema';
import { PAGE_SIZE_IDS, type PageSizeId, type WireframeDeviceId } from '@livesites/design';
import { defineVerb, VerbRefusal, type Verb, type VerbContext } from '../define';
import { changePages, pagesTabOf, type PagesDone, type PagesRefused } from '../pages/pages-calls';
import { resolveTab } from '../addressing';
import { siteItemOf, tabPath } from './shared';
import { changePagesShape } from '../mcp/pages-schema';

const docArg = z.string().describe('A name, id prefix or livesites URL');
const tabFlag = z.string().optional().describe('A tab name or id prefix; the first by default');
// The devices a site's breakpoints are framed as (docs/specs/030-site/site-model.md "Breakpoints and overrides").
const BREAKPOINT_DEVICES = [
  'browser',
  'ipad',
  'iphone',
] as const satisfies readonly WireframeDeviceId[];

const LS_HINT = 'list the pages with: livesites page ls <site>';
const CHANGES_HINT = 'see the changes with: livesites help page set';

const refusal = (r: PagesRefused) =>
  new VerbRefusal({
    status: r.code === 'tab_needed' || r.code.endsWith('_unknown') ? 404 : 400,
    code: r.code,
    message: r.change === undefined ? r.message : `change ${r.change + 1}: ${r.message}`,
    hint: LS_HINT,
  });

// The site, and the tab named (by name or id prefix) when one is.
async function where(ctx: VerbContext, site: string, tab: string | undefined) {
  const siteItem = await siteItemOf(ctx, site);
  const tabId = tab ? resolveTab(siteItem.tabs, tab, site, ctx.log).id : undefined;
  return { siteId: siteItem.id, tabId };
}

const pageOutput = z.object({
  place: z.number(),
  id: z.string(),
  name: z.string().nullable(),
  kind: z.string().nullable(),
  size: z.string(),
  orientation: z.string().nullable(),
  rect: z.object({ x: z.number(), y: z.number(), width: z.number(), height: z.number() }),
  background: z.string().nullable(),
  locked: z.boolean(),
  elements: z.number(),
});
const doneOutput = z.object({
  tabId: z.string(),
  lines: z.array(z.string()),
  pages: z.array(pageOutput),
  rev: z.number(),
});
const doneOf = (done: PagesDone): z.infer<typeof doneOutput> => ({
  tabId: done.tabId,
  lines: done.lines,
  pages: done.pages,
  rev: done.tab.rev,
});
const pageLine = (p: z.infer<typeof pageOutput>) =>
  `${p.place}  ${p.kind ?? 'blank'}  ${p.size}  ${p.rect.x},${p.rect.y} ${p.rect.width}x${p.rect.height}  ${p.name ?? ''}`.trimEnd();

export const pageLs = defineVerb({
  id: 'page.ls',
  summary: "List a tab's pages",
  description:
    "Prints the pages view of a tab: each of the site's wireframe pages with its device (browser for Desktop, ipad for Tablet, iphone for Phone), its rectangle on the canvas and the refs on it, and the layouts on offer.",
  behaviour: 'read',
  input: z.object({
    site: docArg,
    tab: tabFlag,
    budget: z.coerce.number().int().min(1).optional().describe('Fit it to about this many tokens'),
  }),
  output: z.object({ text: z.string() }),
  run: async (ctx, input) => {
    const at = await where(ctx, input.site, input.tab);
    const found = await pagesTabOf(ctx.api, at.siteId, at.tabId);
    if ('ok' in found) throw refusal(found);
    const query = new URLSearchParams({ view: 'pages', door: 'cli' });
    if (input.budget) query.set('budget', String(input.budget));
    const view = await ctx.api.text(`${tabPath(at.siteId, found.tabId)}?${query}`);
    return { text: view.body };
  },
  text: ({ text }) => [text],
  cli: {
    positionals: ['site'],
    examples: ['livesites page ls "Harbour Studio"', 'livesites page ls 3f9c --tab Home'],
    prints: 'the pages view as the api serves it',
  },
});

const sizeArg = z.string().optional().describe(PAGE_SIZE_IDS.join(', '));

export const pageSet = defineVerb({
  id: 'page.set',
  summary: "Change a tab's pages",
  description:
    'One edit to a site\'s pages: the flags make one change, --changes a JSON list of up to 50 as change_pages takes them: add, set, layout, move, duplicate, apply_background_to_all, or delete. E.g. [{"op":"set","page":1,"locked":true}]',
  behaviour: 'destructive',
  input: z.object({
    site: docArg,
    tab: tabFlag,
    changes: z.string().optional().describe('A JSON file, or - for stdin'),
    add: z.enum(['wireframe']).optional().describe('Add a wireframe page'),
    // A site's three breakpoints; another device goes through --changes.
    device: z
      .enum(BREAKPOINT_DEVICES)
      .optional()
      .describe('Its breakpoint: Desktop, Tablet, Phone'),
    page: z.string().optional().describe('Its id, place or name'),
    name: z.string().optional().describe('Name the page'),
    size: sizeArg,
    orientation: z.enum(['portrait', 'landscape']).optional().describe('Turn the page'),
    layout: z.string().optional().describe('A layout id from page ls'),
    move: z.coerce.number().int().min(1).optional().describe('Move it to this place'),
    duplicate: z.boolean().optional().describe('Copy the page'),
    background: z.string().optional().describe('A hex colour, or paper'),
    locked: z.boolean().optional().describe('Lock it (--no-locked unlocks)'),
    backgroundToAll: z.boolean().optional().describe("Its background to its kind's pages"),
    delete: z.boolean().optional().describe('Delete the page'),
  }),
  output: doneOutput,
  run: async (ctx, input) => {
    if (input.changes !== undefined && flagsNamed(input).length)
      throw usage(
        `give --changes or the flags for one change, not both (${flagsNamed(input).join(', ')})`,
      );
    const changes =
      input.changes !== undefined ? await changesFrom(ctx, input.changes) : [changeFrom(input)];
    const at = await where(ctx, input.site, input.tab);
    const done = await changePages(
      ctx.api,
      at.siteId,
      { ...(at.tabId ? { tabId: at.tabId } : {}), changes },
      'cli',
    );
    if (!done.ok) throw refusal(done);
    return doneOf(done);
  },
  text: ({ lines, pages }) => [...lines.map((l) => `~ ${l}`), ...pages.map(pageLine)],
  quiet: ({ pages }) => pages.map((p) => p.id),
  cli: {
    positionals: ['site'],
    examples: [
      'livesites page set "Harbour Studio" --add wireframe --device iphone',
      'livesites page set 3f9c --changes changes.json',
    ],
    prints: 'what changed, then a line per page',
  },
});

async function changesFrom(ctx: VerbContext, source: string): Promise<PageChange[]> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await ctx.readInput(source));
  } catch {
    throw new VerbRefusal({
      status: 400,
      code: 'invalid_value',
      message: '--changes is not JSON',
      hint: CHANGES_HINT,
    });
  }
  const list = Array.isArray(parsed) ? parsed : [parsed];
  if (list.length === 0 || list.length > PAGE_CHANGES_MAX)
    throw new VerbRefusal({
      status: 400,
      code: 'invalid_value',
      message: `--changes holds 1 to ${PAGE_CHANGES_MAX} page changes`,
      hint: CHANGES_HINT,
    });
  // Checked by change_pages' own schema, so a mistake is named by the change and field it is in; the api then reads
  // each one strictly too.
  const checked = changePagesShape.changes.safeParse(list);
  if (!checked.success)
    throw new VerbRefusal({
      status: 400,
      code: 'invalid_value',
      message: checked.error.issues
        .map((i) => {
          const [at, ...field] = i.path;
          return `change ${Number(at) + 1}${field.length ? ` ${field.join('.')}` : ''}: ${i.message}`;
        })
        .join('; '),
      hint: CHANGES_HINT,
    });
  return checked.data;
}

type ChangeFlags = {
  add?: 'wireframe';
  device?: (typeof BREAKPOINT_DEVICES)[number];
  page?: string;
  name?: string;
  background?: string;
  locked?: boolean;
  size?: string;
  orientation?: 'portrait' | 'landscape';
  layout?: string;
  move?: number;
  duplicate?: boolean;
  backgroundToAll?: boolean;
  delete?: boolean;
};

const usage = (message: string) =>
  new VerbRefusal({ status: 400, code: 'usage', message, hint: CHANGES_HINT });

// The change flags given, by their CLI names.
function flagsNamed(flags: ChangeFlags): string[] {
  const named: [string, unknown][] = [
    ['--add', flags.add],
    ['--device', flags.device],
    ['--page', flags.page],
    ['--name', flags.name],
    ['--size', flags.size],
    ['--orientation', flags.orientation],
    ['--background', flags.background],
    // --no-locked is a change too.
    ['--locked', flags.locked === undefined ? undefined : true],
    ['--layout', flags.layout],
    ['--move', flags.move],
    ['--duplicate', flags.duplicate],
    ['--background-to-all', flags.backgroundToAll],
    ['--delete', flags.delete],
  ];
  return named.filter(([, v]) => v !== undefined && v !== false).map(([n]) => n);
}

// The changes the flags name: one is made, more are refused rather than all but one dropped.
function changesNamed(flags: ChangeFlags, fields: object): string[] {
  const named: [string, unknown][] = [
    ['--add', flags.add],
    ['--delete', flags.delete],
    ['--duplicate', flags.duplicate],
    ['--background-to-all', flags.backgroundToAll],
    ['--move', flags.move !== undefined],
    // An add lays its page out and names, sizes and turns it; a page given also takes them as one change.
    ['--layout', !flags.add && flags.layout],
    [
      '--name, --size, --orientation, --background or --locked',
      !flags.add && Object.keys(fields).length > 0,
    ],
  ];
  return named.filter(([, v]) => Boolean(v)).map(([n]) => n);
}

// --background's words as change_pages takes them: paper, or a solid colour.
const backgroundOf = (value: string) =>
  value.toLowerCase() === 'paper' ? { paper: true as const } : { color: value };

function changeFrom(flags: ChangeFlags): PageChange {
  const fields = {
    ...(flags.name !== undefined ? { name: flags.name } : {}),
    ...(flags.size ? { size: flags.size as PageSizeId } : {}),
    ...(flags.orientation ? { orientation: flags.orientation } : {}),
    ...(flags.background !== undefined ? { background: backgroundOf(flags.background) } : {}),
    ...(flags.locked !== undefined ? { locked: flags.locked } : {}),
  };
  const several = changesNamed(flags, fields);
  if (several.length > 1)
    throw usage(
      `one change at a time: ${several.join(' and ')}; give several with --changes <file>`,
    );
  if (flags.add && flags.page !== undefined)
    throw usage(
      '--add takes no --page: the new page goes at the end (place it with --changes and "at")',
    );
  if (flags.add && flags.locked !== undefined)
    throw usage('--add takes no --locked: a new page is unlocked; lock it with --page after');
  if (flags.device && !flags.add)
    throw usage("--device is an added page's: a page keeps the device it was added with");
  if (flags.add)
    return {
      op: 'add',
      kind: flags.add,
      ...(flags.device ? { device: flags.device } : {}),
      ...fields,
      ...(flags.layout ? { layout: flags.layout } : {}),
    };
  const none = () =>
    new VerbRefusal({
      status: 400,
      code: 'invalid_value',
      message: 'say what to do: --add <kind>, or --page <page> with a change, or --changes <file>',
      hint: CHANGES_HINT,
    });
  if (!flags.page) throw none();
  const page = /^\d+$/.test(flags.page) ? Number(flags.page) : flags.page;
  if (flags.delete) return { op: 'delete', page };
  if (flags.duplicate) return { op: 'duplicate', page };
  if (flags.backgroundToAll) return { op: 'apply_background_to_all', page };
  if (flags.move !== undefined) return { op: 'move', page, to: flags.move };
  if (flags.layout) return { op: 'layout', page, layout: flags.layout };
  if (Object.keys(fields).length) return { op: 'set', page, ...fields };
  throw none();
}

export const pagesVerbs: readonly Verb[] = [pageLs, pageSet] as Verb[];
