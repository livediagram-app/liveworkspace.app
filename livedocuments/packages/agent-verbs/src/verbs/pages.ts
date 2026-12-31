// The Pages verbs (docs/specs/024-agents/pages-for-agents.md "The front doors"): `page ls` (the pages
// view), `page set` (change_pages), `article get` (one article as Markdown) and `article set` (write_article),
// over the calls the MCP's change_pages and write_article share. Pages are named by id, place or name; articles
// by id or title.
import { z } from 'zod';
import { PAGE_CHANGES_MAX, readabilityWords, type PageChange } from '@livedocuments/api-schema';
import { ARTICLE_LOOK_IDS, type ArticleLookId, type PageSizeId } from '@livedocuments/document';
import { defineVerb, VerbRefusal, type Verb, type VerbContext } from '../define';
import {
  changePages,
  pagesTabOf,
  readArticle,
  withArticlePictures,
  writeArticle,
  type PagesDone,
  type PagesRefused,
} from '../pages/pages-calls';
import { resolveTab } from '../addressing';
import { HELD_RETRY_INTERVAL_MS, writeFlags } from '../write';
import { columns, documentOf, tabPath } from './shared';
import { savedDesigns } from '../pages/saved-designs';
import { styleTabs } from '../pages/style-tabs';
import { changePagesShape, listLayoutsShape } from '../mcp/pages-schema';
import { layoutsInCategory } from '@livedocuments/templates';

const docArg = z.string().describe('A name, id prefix or livedocuments URL');
const tabFlag = z
  .string()
  .optional()
  .describe('A tab name or id prefix; the first tab when omitted');
const LS_HINT = 'list the pages with: livedocuments page ls <doc>';
const CHANGES_HINT = 'see the changes with: livedocuments help page set';
// A paragraph someone is typing in (spec "Held paragraphs"): waiting is the way through, not another listing.
const HELD_HINT = 'wait for them to pause with: --wait-held <seconds>';

const refusal = (r: PagesRefused) =>
  new VerbRefusal({
    status: r.code === 'tab_needed' || r.code.endsWith('_unknown') ? 404 : 400,
    code: r.code,
    message: r.change === undefined ? r.message : `change ${r.change + 1}: ${r.message}`,
    hint: r.code === 'paragraphs_held' ? HELD_HINT : LS_HINT,
  });

// The document, and the tab named (by name or id prefix) when one is.
async function where(ctx: VerbContext, doc: string, tab: string | undefined) {
  const document = await documentOf(ctx, doc);
  const tabId = tab ? resolveTab(document.tabs, tab, doc, ctx.log).id : undefined;
  return { documentId: document.id, tabId };
}

const pageOutput = z.object({
  place: z.number(),
  id: z.string(),
  name: z.string().nullable(),
  kind: z.string(),
  size: z.string(),
  orientation: z.string().nullable(),
  rect: z.object({ x: z.number(), y: z.number(), width: z.number(), height: z.number() }),
  background: z.string().nullable(),
  locked: z.boolean(),
  flow: z.string().nullable(),
  elements: z.number(),
  design: z.string().optional(),
  // A page this change laid out: its texts in the layout's order, each by ref and slot.
  texts: z
    .array(
      z.object({
        ref: z.string(),
        part: z.string().optional(),
        slot: z.string().nullable(),
        text: z.string(),
        sample: z.literal(true).optional(),
      }),
    )
    .optional(),
});
const articleOutput = z.object({
  flow: z.string(),
  title: z.string(),
  pages: z.array(z.number()),
  blocks: z.number(),
  words: z.number(),
  estimatedPages: z.number(),
  readability: z.object({
    readingMinutes: z.number(),
    sentences: z.number(),
    wordsPerSentence: z.number(),
    longSentences: z.number(),
    ease: z.number().nullable(),
    level: z.string().nullable(),
  }),
  look: z.string().nullable(),
});
const doneOutput = z.object({
  tabId: z.string(),
  lines: z.array(z.string()),
  pages: z.array(pageOutput),
  articles: z.array(articleOutput),
  rev: z.number(),
});
const doneOf = (done: PagesDone): z.infer<typeof doneOutput> => ({
  tabId: done.tabId,
  lines: done.lines,
  pages: done.pages,
  articles: done.articles,
  rev: done.tab.rev,
});
// A page's line, then under it each text a change laid out: its ref, its slot, its words (marked while they are
// still the layout's sample, to replace by ref or slot).
const pageLines = (p: z.infer<typeof pageOutput>) => [
  `${p.place}  ${p.kind}  ${p.size}  ${p.rect.x},${p.rect.y} ${p.rect.width}x${p.rect.height}  ${p.name ?? ''}`.trimEnd(),
  ...(p.texts ?? []).map(
    (t) =>
      `   ${t.ref}${t.part ? ` ${t.part}` : ''}  ${t.slot ?? '-'}  ${JSON.stringify(t.text)}${t.sample ? '  (sample)' : ''}`,
  ),
];
// An article in a line: where it is, how long, how easily it reads and its look.
const articleLine = (a: z.infer<typeof articleOutput>) =>
  [
    `article ${a.flow} ${JSON.stringify(a.title)}`,
    `${a.pages.length === 1 ? 'page' : 'pages'} ${a.pages.join(',')}`,
    `${a.words} ${a.words === 1 ? 'word' : 'words'}`,
    `about ${a.estimatedPages} ${a.estimatedPages === 1 ? 'page' : 'pages'} laid out`,
    readabilityWords(a.readability),
    a.look ? `look ${a.look}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

export const pageLs = defineVerb({
  id: 'page.ls',
  summary: "List a tab's pages and articles",
  description:
    'Prints the pages view of a Pages tab: each page with its rectangle on the canvas and the refs on it, each article as Markdown, and the layouts on offer.',
  behaviour: 'read',
  input: z.object({
    doc: docArg,
    tab: tabFlag,
    budget: z.coerce.number().int().min(1).optional().describe('Fit it to about this many tokens'),
  }),
  output: z.object({ text: z.string() }),
  run: async (ctx, input) => {
    const at = await where(ctx, input.doc, input.tab);
    const found = await pagesTabOf(ctx.api, at.documentId, at.tabId);
    if ('ok' in found) throw refusal(found);
    const query = new URLSearchParams({ view: 'pages', door: 'cli' });
    if (input.budget) query.set('budget', String(input.budget));
    const view = await ctx.api.text(`${tabPath(at.documentId, found.tabId)}?${query}`);
    return { text: view.body };
  },
  text: ({ text }) => [text],
  cli: {
    positionals: ['doc'],
    examples: ['livedocuments page ls "Pitch deck"', 'livedocuments page ls 3f9c --tab Slides'],
    prints: 'the pages view as the api serves it',
  },
});

export const pageDesigns = defineVerb({
  id: 'page.designs',
  summary: 'The Page Designs saved to your Library',
  description:
    'Lists the designs saved to your own space and your teams’ Library: id, whose, name. Pass an id to page set --design or --tab-design.',
  behaviour: 'read',
  input: z.object({}),
  output: z.object({
    designs: z.array(z.object({ id: z.string(), title: z.string(), whose: z.string() })),
  }),
  listKey: 'designs',
  run: async (ctx) => ({
    designs: (await savedDesigns(ctx.api)).map((d) => ({
      id: d.id,
      title: d.title,
      whose: d.scope === 'personal' ? 'My Work' : (d.team ?? 'a team'),
    })),
  }),
  text: ({ designs }) => columns(designs.map((d) => [d.id, d.whose, JSON.stringify(d.title)])),
  quiet: ({ designs }) => designs.map((d) => d.id),
  cli: {
    positionals: [],
    examples: [
      'livedocuments page designs',
      'livedocuments page set "Deck" --tab-design saved:3f9c',
    ],
    prints: 'one saved design a line: id, whose, name',
  },
});

// One category of the layouts a kind offers, each with when to use it (docs/specs/015-api/cli.md "Commands", the CLI's
// list_layouts, Work Tracker 1767). The bundled catalogue: no api call.
export const pageLayouts = defineVerb({
  id: 'page.layouts',
  summary: 'One category of page layouts, with when to use each',
  description:
    'Lists one category of the layouts a slide or an infographic page is laid out from: id, name and when to use it, when not to and what to fill in. Pass an id to page set --layout.',
  behaviour: 'read',
  input: z.object(listLayoutsShape),
  output: z.object({
    kind: z.string(),
    category: z.string(),
    job: z.string(),
    layouts: z.array(z.object({ id: z.string(), label: z.string(), whenToUse: z.string() })),
  }),
  listKey: 'layouts',
  run: async (_ctx, { kind, category }) => {
    const found = layoutsInCategory(kind, category)!;
    return {
      kind,
      category: found.category.id,
      job: found.category.job,
      layouts: found.layouts.map((l) => ({ id: l.id, label: l.label, whenToUse: l.whenToUse })),
    };
  },
  text: ({ layouts }) =>
    layouts.length
      ? layouts.map((l) => `${l.id}  ${JSON.stringify(l.label)}  ${l.whenToUse}`)
      : ['no layouts of this kind in this category'],
  quiet: ({ layouts }) => layouts.map((l) => l.id),
  cli: {
    positionals: ['kind', 'category'],
    examples: [
      'livedocuments page layouts slide data',
      'livedocuments page layouts infographic steps',
    ],
    prints: 'one layout a line: id, name, when to use it',
  },
});

const sizeArg = z.string().optional().describe('a4, letter, a3, square, slide, ...');

export const pageSet = defineVerb({
  id: 'page.set',
  summary: "Change a tab's pages",
  description:
    'Adds, changes, moves, copies or deletes pages: the flags one, --changes up to 50 ([{"op":"delete","page":3}]).',
  behaviour: 'destructive',
  input: z.object({
    doc: docArg,
    tab: tabFlag,
    changes: z.string().optional().describe('A JSON file of changes, or -'),
    add: z
      .enum(['infographic', 'slide', 'flashcard'])
      .optional()
      .describe('Add a page of this kind'),
    page: z.string().optional().describe('The page by id, place or name'),
    name: z.string().optional().describe('Name it'),
    size: sizeArg,
    orientation: z.enum(['portrait', 'landscape']).optional().describe('Turn the page'),
    background: z.string().optional().describe('A hex colour or paper'),
    locked: z.boolean().optional().describe('Lock it; --no-locked unlocks'),
    layout: z.string().optional().describe('A layout id from page ls'),
    move: z.coerce
      .number()
      .int()
      .min(1)
      .optional()
      .describe('Its new place (with --add, its place)'),
    duplicate: z.boolean().optional().describe('Copy it'),
    backgroundToAll: z.boolean().optional().describe('Its background on all of its kind'),
    delete: z.boolean().optional().describe('Delete it'),
    design: z.string().optional().describe('Its design: id, saved:<id>, none or tab'),
    tabDesign: z.string().optional().describe('All pages’ design: id, saved:<id>, auto or none'),
  }),
  output: doneOutput,
  run: async (ctx, input) => {
    // --changes is the whole edit: a change flag beside it would be dropped without a word.
    if (input.changes !== undefined && changeFlagsGiven(input).length)
      throw combined(['--changes', ...changeFlagsGiven(input)]);
    const changes =
      input.changes !== undefined ? await changesFrom(ctx, input.changes) : [changeFrom(input)];
    const at = await where(ctx, input.doc, input.tab);
    const done = await changePages(
      ctx.api,
      at.documentId,
      { ...(at.tabId ? { tabId: at.tabId } : {}), changes },
      'cli',
    );
    if (!done.ok) throw refusal(done);
    return doneOf(done);
  },
  text: ({ lines, pages }) => [...lines.map((l) => `~ ${l}`), ...pages.flatMap(pageLines)],
  quiet: ({ pages }) => pages.map((p) => p.id),
  cli: {
    positionals: ['doc'],
    examples: [
      'livedocuments page set 3f9c --page 2 --background "#0f172a"',
      'livedocuments page set 3f9c --changes changes.json',
    ],
    prints: 'what changed, then each page and its laid-out texts',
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
  // Checked as change_pages checks them, then sent as given: the api reads each one strictly and names what it
  // refuses.
  const checked = changePagesShape.changes.safeParse(list);
  if (!checked.success) {
    const [issue] = checked.error.issues;
    const [at, ...path] = issue!.path;
    throw new VerbRefusal({
      status: 400,
      code: 'invalid_value',
      message: `change ${Number(at) + 1}${path.length ? ` ${path.join('.')}` : ''}: ${issue!.message}`,
      hint: CHANGES_HINT,
    });
  }
  return list as PageChange[];
}

type ChangeFlags = {
  add?: 'infographic' | 'slide' | 'flashcard';
  page?: string;
  name?: string;
  size?: string;
  orientation?: 'portrait' | 'landscape';
  background?: string;
  locked?: boolean;
  layout?: string;
  move?: number;
  duplicate?: boolean;
  backgroundToAll?: boolean;
  delete?: boolean;
  design?: string;
  tabDesign?: string;
};

// Each change flag by its name on the command line, when given.
const FLAG_NAMES: [keyof ChangeFlags, string][] = [
  ['add', '--add'],
  ['page', '--page'],
  ['delete', '--delete'],
  ['duplicate', '--duplicate'],
  ['backgroundToAll', '--background-to-all'],
  ['move', '--move'],
  ['layout', '--layout'],
  ['name', '--name'],
  ['size', '--size'],
  ['orientation', '--orientation'],
  ['background', '--background'],
  ['locked', '--locked'],
  ['design', '--design'],
  ['tabDesign', '--tab-design'],
];
// --no-locked is a change too: it unlocks.
const given = (flags: ChangeFlags, key: keyof ChangeFlags) =>
  key === 'locked'
    ? flags.locked !== undefined
    : flags[key] !== undefined && flags[key] !== false && flags[key] !== '';
const changeFlagsGiven = (flags: ChangeFlags) =>
  FLAG_NAMES.filter(([key]) => given(flags, key)).map(([, name]) => name);

// Flags that make more than one change, refused rather than half sent: one change a run, so none is ever dropped
// while the command says it worked (docs/specs/024-agents/pages-for-agents.md).
const combined = (names: readonly string[]) =>
  new VerbRefusal({
    status: 400,
    code: 'invalid_value',
    message: `${names.join(', ')} make more than one change; the flags make one, so give several with --changes <file>`,
    hint: CHANGES_HINT,
  });

// A design as the flags name it; the api reads it strictly (an id or a name) and names the closest when unknown.
const designOf = (v: string) =>
  (v === 'none' || v === 'tab' ? v : { id: v }) as Extract<PageChange, { op: 'set' }>['design'];

// A background as --background names it: the plain paper, or a solid colour.
const backgroundOf = (v: string) => (v === 'paper' ? { paper: true as const } : { color: v });

function changeFrom(flags: ChangeFlags): PageChange {
  // The tab's design is a change of its own (docs/specs/011-theme/page-designs.md "Agents").
  if (given(flags, 'tabDesign')) {
    const other = changeFlagsGiven(flags).filter((n) => n !== '--tab-design');
    if (other.length) throw combined(['--tab-design', ...other]);
    const v = flags.tabDesign!;
    return {
      op: 'tab_design',
      design: v === 'none' ? null : v === 'auto' ? 'auto' : (designOf(v) as { id: never }),
    };
  }
  const fields = {
    ...(flags.name !== undefined ? { name: flags.name } : {}),
    ...(flags.size ? { size: flags.size as PageSizeId } : {}),
    ...(flags.orientation ? { orientation: flags.orientation } : {}),
    ...(flags.design ? { design: designOf(flags.design) } : {}),
    ...(flags.background ? { background: backgroundOf(flags.background) } : {}),
  };
  if (flags.add) {
    // An add is named, sized, turned, laid out and put at a place (--move) in one change; nothing else goes with it.
    const other = (['page', 'delete', 'duplicate', 'backgroundToAll', 'locked'] as const).filter(
      (k) => given(flags, k),
    );
    if (other.length) throw combined(changeFlagsGiven(flags));
    return {
      op: 'add',
      kind: flags.add,
      ...fields,
      ...(flags.layout ? { layout: flags.layout } : {}),
      ...(flags.move !== undefined ? { at: flags.move } : {}),
    };
  }
  const none = () =>
    new VerbRefusal({
      status: 400,
      code: 'invalid_value',
      message: 'say what to do: --add <kind>, or --page <page> with a change, or --changes <file>',
      hint: CHANGES_HINT,
    });
  if (!flags.page) throw none();
  const page = /^\d+$/.test(flags.page) ? Number(flags.page) : flags.page;
  // The changes the flags ask of the page: one each for delete, duplicate, background to all, move and layout, and
  // one set for any of name, size, orientation and design.
  const asked: PageChange[] = [
    ...(flags.delete ? [{ op: 'delete', page } as const] : []),
    ...(flags.duplicate ? [{ op: 'duplicate', page } as const] : []),
    ...(flags.backgroundToAll ? [{ op: 'apply_background_to_all', page } as const] : []),
    ...(flags.move !== undefined ? [{ op: 'move', page, to: flags.move } as const] : []),
    ...(flags.layout ? [{ op: 'layout', page, layout: flags.layout } as const] : []),
    ...(Object.keys(fields).length || flags.locked !== undefined
      ? [
          {
            op: 'set',
            page,
            ...fields,
            ...(flags.locked !== undefined ? { locked: flags.locked } : {}),
          } as const,
        ]
      : []),
  ];
  if (asked.length > 1) throw combined(changeFlagsGiven(flags).filter((n) => n !== '--page'));
  if (asked.length === 0) throw none();
  return asked[0]!;
}

export const articleGet = defineVerb({
  id: 'article.get',
  summary: 'Print an article as Markdown',
  description:
    'Prints an article’s writing as the Markdown article set takes (front matter for the title, [zone <id>] lines for its zones, ![alt](<id>) for its pictures), to edit and write back.',
  behaviour: 'read',
  input: z.object({
    doc: docArg,
    tab: tabFlag,
    article: z
      .string()
      .optional()
      .describe('The article by id or title; the only one when omitted'),
  }),
  output: z.object({ flow: z.string(), title: z.string(), markdown: z.string() }),
  run: async (ctx, input) => {
    const at = await where(ctx, input.doc, input.tab);
    const read = await readArticle(ctx.api, at.documentId, {
      ...(at.tabId ? { tabId: at.tabId } : {}),
      ...(input.article ? { article: input.article } : {}),
    });
    if (!read.ok) throw refusal(read);
    return { flow: read.flow, title: read.title, markdown: read.markdown };
  },
  text: ({ markdown }) => [markdown.replace(/\n$/, '')],
  cli: {
    positionals: ['doc'],
    examples: [
      'livedocuments article get "Project brief" > brief.md',
      'livedocuments article get 3f9c --article Notes',
    ],
    prints: 'the article as Markdown',
  },
});

export const articleSet = defineVerb({
  id: 'article.set',
  summary: 'Write an article from Markdown',
  description:
    'Writes an article from a Markdown file (or - for stdin): a new one, or over or after (--append) one named by id or title. The editor flows it onto as many pages as it needs. ![alt](src) places a picture: a gallery image id, or an https URL fetched into the gallery.',
  behaviour: 'destructive',
  input: z.object({
    doc: docArg,
    tab: tabFlag,
    file: z.string().describe('The Markdown file, or - for stdin'),
    article: z.string().optional().describe('The article by id or title'),
    new: z.boolean().optional().describe('Start a new article'),
    append: z.boolean().optional().describe('Add after the last block instead of replacing'),
    size: sizeArg,
    orientation: z
      .enum(['portrait', 'landscape'])
      .optional()
      .describe('A new article’s orientation'),
    look: z
      .enum(ARTICLE_LOOK_IDS as [ArticleLookId, ...ArticleLookId[]])
      .optional()
      .describe('clean, classic, report, notebook or bold'),
    accent: z.string().optional().describe('The accent colour, a hex'),
    pageNumbers: z.boolean().optional().describe('Page numbers on'),
    // A paragraph a person is typing in holds the write back (docs/specs/024-agents/pages-for-agents.md "Held
    // paragraphs"): retried every HELD_RETRY_INTERVAL_MS while the next try fits in the seconds given.
    waitHeld: writeFlags.waitHeld.describe(
      'Retry this many seconds while people hold the paragraphs',
    ),
  }),
  output: doneOutput.extend({ flow: z.string(), title: z.string(), created: z.boolean() }),
  run: async (ctx, input) => {
    const at = await where(ctx, input.doc, input.tab);
    // Its pictures' https URLs go into the gallery once, before the first try (pages-for-agents.md "Pictures in an
    // article's Markdown").
    const pictured = await withArticlePictures(
      ctx.api,
      at.documentId,
      await ctx.readInput(input.file),
      'cli',
    );
    if (!pictured.ok) throw refusal(pictured);
    const { markdown } = pictured;
    const write = () =>
      writeArticle(
        ctx.api,
        at.documentId,
        {
          ...(at.tabId ? { tabId: at.tabId } : {}),
          markdown,
          ...(input.article ? { article: input.article } : {}),
          ...(input.new ? { new: true } : {}),
          ...(input.append ? { mode: 'append' as const } : {}),
          ...(input.size ? { size: input.size as PageSizeId } : {}),
          ...(input.orientation ? { orientation: input.orientation } : {}),
          ...(input.look ? { look: input.look } : {}),
          ...(input.accent ? { accent: input.accent } : {}),
          ...(input.pageNumbers !== undefined ? { pageNumbers: input.pageNumbers } : {}),
        },
        'cli',
      );
    const started = ctx.now();
    let done = await write();
    for (let attempt = 1; !done.ok && done.code === 'paragraphs_held'; attempt += 1) {
      if (!input.waitHeld || ctx.now() - started + HELD_RETRY_INTERVAL_MS > input.waitHeld * 1000)
        break;
      ctx.log(`held retry ${attempt}`);
      await ctx.sleep(HELD_RETRY_INTERVAL_MS);
      done = await write();
    }
    if (!done.ok) throw refusal(done);
    const article = done.article!;
    return { ...doneOf(done), flow: article.flow, title: article.title, created: article.created };
  },
  text: ({ lines, articles }) => [...lines.map((l) => `~ ${l}`), ...articles.map(articleLine)],
  quiet: ({ flow }) => [flow],
  cli: {
    positionals: ['doc', 'file'],
    examples: [
      'livedocuments article set "Project brief" brief.md',
      'cat notes.md | livedocuments article set 3f9c - --article Notes --append',
    ],
    prints: 'what was written',
  },
});

const FINISHES = ['flexible', 'professional', 'sketch', 'marker'] as const;

export const tabStyle = defineVerb({
  id: 'tab.style',
  summary: 'Restyle a tab, or every tab',
  description:
    'Gives a tab (every tab you can reach, without --tab) a new look, one edit each: a style recipe (auto picks one for the words), or a theme, font or finish, each over the recipe\u2019s.',
  behaviour: 'write',
  input: z.object({
    doc: docArg,
    tab: z.string().optional().describe('A tab name or id prefix; every tab when omitted'),
    style: z.string().optional().describe('A recipe id, or auto'),
    theme: z.string().optional().describe('A theme id'),
    font: z.string().optional().describe('A font id'),
    finish: z.enum(FINISHES).optional().describe('flexible, professional, sketch or marker'),
  }),
  output: z.object({
    tabs: z.array(z.object({ tabId: z.string(), name: z.string(), rev: z.number() })),
    lines: z.array(z.string()),
  }),
  run: async (ctx, { doc, tab, ...look }) => {
    const at = await where(ctx, doc, tab);
    const done = await styleTabs(ctx.api, at.documentId, at.tabId, look, 'cli');
    if (!done.ok)
      throw new VerbRefusal({
        status: 400,
        code: done.code,
        message: done.message,
        hint: Object.values(look).some(Boolean)
          ? 'see the flags with: livedocuments tab style --help'
          : 'give --style, --theme, --font or --finish',
      });
    return { tabs: done.tabs, lines: done.lines };
  },
  text: ({ lines }) => lines.map((l) => `~ ${l}`),
  quiet: ({ tabs }) => tabs.map((t) => t.tabId),
  cli: {
    positionals: ['doc'],
    examples: [
      'livedocuments tab style "Pitch deck" --style auto',
      'livedocuments tab style 3f9c --tab Slides --theme forest --font lora',
    ],
    prints: 'what changed on each tab',
  },
});

export const pagesVerbs: readonly Verb[] = [
  pageLs,
  pageSet,
  pageDesigns,
  pageLayouts,
  articleGet,
  articleSet,
] as Verb[];
