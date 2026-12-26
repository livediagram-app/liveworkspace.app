// The knowledgebase commands (docs/specs/024-agents/knowledgebase-for-agents.md "CLI"): `context`, `pages`, `search`,
// `read`, `new`, `suggest`, `write`, `move` and `gap`, each the CLI's form of an MCP tool and one request to the
// same route (get_context, list_pages, search_pages, read_page, create_page, suggest_edit, write_page, move_page,
// report_gap). A knowledgebase is named as every command names one (a name, an id prefix or a link); a page by its
// id or its title. Every page and passage prints how far it can be trusted. `import` and `export` are the CLI's own
// (they read and write files): verbs/knowledge-files.ts.
import { z } from 'zod';
import type {
  CreatePageResponse,
  KnowledgeAgentContextResponse,
  KnowledgePageReadResponse,
  KnowledgePagesResponse,
  KnowledgeSearchResponse,
  KnowledgeSourceHit,
  MovePageResponse,
  PagesAnswer,
  SuggestEditResponse,
} from '@liveknowledge/api-schema';
import { onceMade } from '@liveworkspace/agent-verbs/part-way';
import { resolveDocument } from '../addressing';
import { apiRefusalOf } from '../api-refusal';
import { defineVerb, VerbRefusal, type Verb, type VerbContext } from '../define';
import {
  aiEditingFieldsOf,
  aiEditingLine,
  jsonBody,
  knowledgePath,
  labelPage,
  pageRefOf,
  resultTrustOf,
  reviewPeriodLine,
  reviewPeriodOf,
  treeRowLine,
  treeRowOf,
  trustFieldsOf,
  trustLine,
  withPictureUrlsUploaded,
} from '../knowledge';
import {
  createPageOutput,
  getContextOutput,
  LIST_PAGES_MAX_LIMIT,
  listPagesOutput,
  movePageOutput,
  readPageOutput,
  searchPagesOutput,
  SEARCH_MAX_LIMIT,
  suggestEditOutput,
  writePageOutput,
} from '../mcp/knowledge-schema';
import {
  coverFlags,
  coverOf,
  coverWords,
  sentFromFlag,
  sentFromLine,
  sentFromOf,
} from './knowledge-write-flags';

type SentFromAnswer = 'recorded' | 'not recorded';

const docArg = z.string().describe('The knowledgebase: a name, id prefix or liveknowledge URL');
const pageArg = z.string().describe('The page: its id, or its title when one page alone has it');

// The knowledgebase a command names, its share code applied.
export async function knowledgebaseOf(ctx: VerbContext, doc: string): Promise<string> {
  const resolved = await resolveDocument(ctx.api, doc, ctx.host, ctx.log);
  if (resolved.shareCode) ctx.useShareCode(resolved.shareCode);
  return resolved.id;
}

// The AI Editing sentence names the MCP's tools; on the command line, text and --json alike, it names the commands.
export const aiEditingInCliWords = <T extends { ai_editing_allows: string }>(f: T): T => ({
  ...f,
  ai_editing_allows: f.ai_editing_allows
    .replace(/\bsuggest_edit\b/g, 'liveknowledge suggest')
    .replace(/\bwrite_page\b/g, 'liveknowledge write'),
});

// Each command answers its tool's output, without the line that names the next tool to call.
const named = (p: { page: string; title: string }) => `"${p.title}" (${p.page})`;

// The Markdown with its pictures' https URLs fetched into the caller's gallery and named by id, as `image add` uploads
// one (knowledgebase-for-agents.md "Pictures in a page's Markdown").
const withPictures = (ctx: VerbContext, markdown: string) =>
  withPictureUrlsUploaded(ctx.api, markdown, {
    source: 'cli',
    words: { list: 'liveknowledge image ls', remove: 'liveknowledge image rm' },
  });

export const context = defineVerb({
  id: 'context',
  summary: 'The pages every agent reads first',
  description:
    'Prints the knowledgebase’s Always in Context pages as Markdown, in the order of the page tree and within the context budget, with how far each can be trusted, the knowledgebase’s Review Period (how long after it was verified a page comes due for review), its AI Editing (how far an agent may change pages itself), and what this credential may do there (its role and scopes). Run it first.',
  behaviour: 'read',
  input: z.object({ doc: docArg }),
  output: z.object(getContextOutput).omit({ next: true }),
  run: async (ctx, input) => {
    const id = await knowledgebaseOf(ctx, input.doc);
    const c = await ctx.api.json<KnowledgeAgentContextResponse>(knowledgePath(id, 'context'));
    return {
      knowledgebase: c.name,
      role: c.role,
      scopes: c.scopes,
      review_period: reviewPeriodOf(c.reviewEvery),
      ...aiEditingInCliWords(aiEditingFieldsOf(c.aiEditing, c.aiEditUnverifies, c.scopes)),
      budget_tokens: c.budget,
      tokens: c.tokens,
      pages: c.pages.map((p) => ({
        ...pageRefOf(p),
        markdown: p.markdown,
        tokens: p.tokens,
        ...trustFieldsOf(p.trust),
      })),
      left_out: c.leftOut.map((p) => ({ ...pageRefOf(p), tokens: p.tokens })),
      page_count: c.pageCount,
    };
  },
  text: (o) => [
    `${o.knowledgebase} · ${o.page_count} ${o.page_count === 1 ? 'page' : 'pages'} · ${reviewPeriodLine(o.review_period)} · ${aiEditingLine(o)} · you act as ${o.role} · scopes: ${o.scopes.join(', ')} · ${o.tokens} of ${o.budget_tokens} tokens`,
    o.ai_editing_allows,
    ...o.pages.flatMap((p) => ['', `--- ${named(p)} · ${trustLine(p)}`, p.markdown.trimEnd()]),
    ...o.left_out.map((p) => `left out (over the budget): ${named(p)}, ${p.tokens} tokens`),
  ],
  cli: {
    positionals: ['doc'],
    examples: ['liveknowledge context Handbook', 'liveknowledge context 3f9c --json'],
    prints: 'a line on the knowledgebase and this credential, then each context page as Markdown',
  },
});

export const pages = defineVerb({
  id: 'pages',
  summary: 'The page tree',
  description:
    'Prints the knowledgebase’s pages in tree order: each page’s title and id, indented under its parent, with how far it can be trusted (verified, review due, never verified, in conflict), after one line saying the knowledgebase’s Review Period. --under prints one page and the pages under it, --labels the pages carrying a label; --limit and --offset print part of the list.',
  behaviour: 'read',
  input: z.object({
    doc: docArg,
    under: z.string().optional().describe('Only this page and the pages under it'),
    labels: z
      .string()
      .min(1)
      .optional()
      .describe('Only pages carrying any of these labels, by name, comma separated'),
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(LIST_PAGES_MAX_LIMIT)
      .optional()
      .describe('At most this many rows (default all)'),
    offset: z.coerce.number().int().min(0).optional().describe('Skip this many rows'),
  }),
  output: z.object(listPagesOutput).omit({ next: true }),
  listKey: 'pages',
  run: async (ctx, input) => {
    const id = await knowledgebaseOf(ctx, input.doc);
    const listed = await ctx.api.json<KnowledgePagesResponse>(
      knowledgePath(id, 'pages') +
        (input.labels ? `?labels=${encodeURIComponent(input.labels)}` : ''),
    );
    const review_period = reviewPeriodOf(listed.reviewEvery);
    // Matched rows, then the part --offset and --limit ask for: count is every match, more what follows the part.
    const part = (rows: ReturnType<typeof treeRowOf>[]) => {
      const from = input.offset ?? 0;
      const shown = rows.slice(from, input.limit === undefined ? undefined : from + input.limit);
      return {
        count: rows.length,
        review_period,
        pages: shown,
        more: Math.max(0, rows.length - from - shown.length),
      };
    };
    const rows = listed.pages.map(treeRowOf);
    if (input.under === undefined) return part(rows);
    // A label-scoped list leaves out the pages between, so the subtree is read off the whole tree and the labelled
    // rows kept from it (the page named need not carry the labels itself), as list_pages does.
    const tree = input.labels
      ? (await ctx.api.json<KnowledgePagesResponse>(knowledgePath(id, 'pages'))).pages.map(
          treeRowOf,
        )
      : rows;
    const key = input.under.toLowerCase().replace(/\s+/g, ' ').trim();
    const tops = tree.filter(
      (r) => r.page === input.under || r.title.toLowerCase().replace(/\s+/g, ' ').trim() === key,
    );
    if (tops.length !== 1)
      throw new VerbRefusal({
        status: 404,
        code: tops.length > 1 ? 'page_ambiguous' : 'page_unknown',
        message:
          tops.length > 1
            ? `${tops.length} pages are titled "${input.under}": name one by its id`
            : `no page "${input.under}" in this knowledgebase`,
        lines: tops.map(named),
        hint: `liveknowledge pages ${JSON.stringify(input.doc)}`,
      });
    const at = tree.indexOf(tops[0]!);
    const end = tree.findIndex((r, i) => i > at && r.depth <= tops[0]!.depth);
    const subtree = new Set(tree.slice(at, end < 0 ? tree.length : end).map((r) => r.page));
    return part(rows.filter((r) => subtree.has(r.page)));
  },
  text: (o) =>
    o.pages.length === 0
      ? ['no pages']
      : [
          // Once, for every row's review date.
          `${o.count} ${o.count === 1 ? 'page' : 'pages'} · ${reviewPeriodLine(o.review_period)}`,
          ...o.pages.map(
            (p) => `${'  '.repeat(p.depth - 1)}${p.title}  (${p.page})  ${treeRowLine(p)}`,
          ),
          ...(o.more > 0 ? [`${o.more} more: raise --limit or --offset`] : []),
        ],
  quiet: (o) => o.pages.map((p) => p.page),
  cli: {
    positionals: ['doc'],
    examples: [
      'liveknowledge pages Handbook --labels Engineering',
      'liveknowledge pages Handbook --under Deploys --limit 20 -q',
    ],
    prints:
      'the page count and the Review Period, then one line a page: its title, id and trust, indented by depth',
  },
});

// A source hit as search_pages answers it (search-and-ask.md "Sources"): the match marks dropped, the day it was read.
const sourceHitOf = (h: KnowledgeSourceHit) => ({
  app: h.app,
  item: h.itemName,
  itemId: h.itemId,
  place: h.title,
  snippet: h.snippet.replaceAll('\u0002', '').replaceAll('\u0003', ''),
  asOf: new Date(h.readAt).toISOString().slice(0, 10),
});

export const search = defineVerb({
  id: 'search',
  summary: 'Find passages',
  description:
    'Searches the knowledgebase’s own index: pages whose title matches first, then passages of the writing, verified pages before others. Each result prints its page, the headings it sits under, how far it can be trusted, and the passage. A search that finds nothing is recorded as a question the knowledgebase could not answer.',
  behaviour: 'read',
  input: z.object({
    doc: docArg,
    query: z.array(z.string()).min(1).describe('What to look for, in plain words'),
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(SEARCH_MAX_LIMIT)
      .optional()
      .describe(`At most this many results (default ${SEARCH_MAX_LIMIT})`),
    labels: z
      .string()
      .min(1)
      .optional()
      .describe('Only pages carrying any of these labels, by name, comma separated'),
  }),
  output: z.object(searchPagesOutput).omit({ next: true }),
  listKey: 'results',
  run: async (ctx, input) => {
    const id = await knowledgebaseOf(ctx, input.doc);
    const found = await ctx.api.json<KnowledgeSearchResponse>(
      `${knowledgePath(id, 'search')}?q=${encodeURIComponent(input.query.join(' '))}` +
        (input.labels ? `&labels=${encodeURIComponent(input.labels)}` : ''),
    );
    const shown = found.results.slice(0, input.limit ?? SEARCH_MAX_LIMIT);
    return {
      count: shown.length,
      results: shown.map((r) => ({
        ...pageRefOf(r),
        ...(r.headings.length > 0 ? { heading: r.headings.join(' > ') } : {}),
        ...(r.isTitle || r.text === undefined ? {} : { passage: r.text }),
        ...resultTrustOf(r),
      })),
      more: found.results.length - shown.length,
      ...(found.sources?.length ? { sources: found.sources.map(sourceHitOf) } : {}),
    };
  },
  text: (o) =>
    o.results.length === 0 && !o.sources?.length
      ? ['no passage matches (recorded as a question the knowledgebase could not answer)']
      : [
          ...o.results.flatMap((r) => [
            `${r.title}${r.heading ? ` > ${r.heading}` : ''}  (${r.page})  ${trustLine(r)}`,
            ...(r.passage ? [`  ${r.passage.replace(/\n+/g, '\n  ')}`] : []),
          ]),
          ...(o.more > 0 ? [`${o.more} more: raise --limit`] : []),
          ...(o.sources ?? []).map(
            (h) =>
              `${h.item} > ${h.place}  (${h.app}, as of ${h.asOf}, not verified)\n  ${h.snippet}`,
          ),
        ],
  quiet: (o) => o.results.map((r) => r.page),
  cli: {
    positionals: ['doc', '...query'],
    examples: [
      'liveknowledge search Handbook when do we deploy',
      'liveknowledge search Handbook rollback --limit 3 --labels Engineering --json',
    ],
    prints: 'each result’s page, headings and trust, then its passage',
  },
});

export const read = defineVerb({
  id: 'read',
  summary: 'Print a page as Markdown',
  description:
    'Prints one page as Markdown, its links to other pages as [[Title]] with their current titles, then a footer: how far the page can be trusted, the pages that link to it, the pages under it, its labels and its cover. --heading prints one section, --max-chars the first part. The Markdown is what write and suggest take.',
  behaviour: 'read',
  input: z.object({
    doc: docArg,
    page: pageArg,
    heading: z.string().optional().describe('Only this heading’s section'),
    maxChars: z.coerce
      .number()
      .int()
      .min(1)
      .optional()
      .describe('At most this many characters, cut at a paragraph break'),
  }),
  output: z.object(readPageOutput).omit({ next: true }),
  run: async (ctx, input) => {
    const id = await knowledgebaseOf(ctx, input.doc);
    const query = new URLSearchParams({
      ...(input.maxChars ? { maxChars: String(input.maxChars) } : {}),
      ...(input.heading ? { heading: input.heading } : {}),
    }).toString();
    const { page } = await ctx.api.json<KnowledgePageReadResponse>(
      `${knowledgePath(id, 'pages', input.page)}${query ? `?${query}` : ''}`,
    );
    return {
      ...pageRefOf(page),
      rev: page.rev,
      markdown: page.markdown,
      chars: page.chars,
      left_out: page.leftOut,
      headings: page.headings,
      ...(page.parent ? { parent: page.parent } : {}),
      backlinks: page.backlinks.map(pageRefOf),
      subpages: page.subpages.map(pageRefOf),
      ...(page.cover ? { cover: page.cover } : {}),
      ...(page.labels?.length ? { labels: page.labels } : {}),
      ...trustFieldsOf(page.trust),
      direct_write: page.aiWrite === true,
    };
  },
  text: (o) => [
    o.markdown.trimEnd(),
    '',
    `--- ${named(o)} · rev ${o.rev} · ${trustLine(o)}`,
    ...(o.left_out > 0 ? [`--- ${o.left_out} of ${o.chars} characters left out`] : []),
    ...(o.backlinks.length ? [`--- linked from: ${o.backlinks.map(named).join(', ')}`] : []),
    ...(o.subpages.length ? [`--- subpages: ${o.subpages.map(named).join(', ')}`] : []),
    ...(o.labels?.length ? [`--- labels: ${o.labels.join(', ')}`] : []),
    ...(o.cover ? [`--- cover: ${coverWords(o.cover)}`] : []),
  ],
  // The Markdown alone, to edit and write back.
  quiet: (o) => [o.markdown.trimEnd()],
  cli: {
    positionals: ['doc', 'page'],
    examples: [
      'liveknowledge read Handbook Deploys',
      'liveknowledge read Handbook Deploys --heading "When we deploy" -q > section.md',
    ],
    prints: 'the page as Markdown, then its trust, backlinks, subpages, labels and cover',
  },
});

export const newPage = defineVerb({
  id: 'new',
  summary: 'Add a page from Markdown',
  description:
    'Adds a page to the knowledgebase from a Markdown file (or - for stdin), under --parent or at the top level. [[Title]] links to that page; ![alt](src) places a picture, src a gallery image id or an https URL fetched into the gallery. The page is live at once, its verification status never-verified until a person verifies it. Needs the suggest scope.',
  behaviour: 'write',
  input: z.object({
    doc: docArg,
    title: z.string().min(1).describe('The page’s title'),
    file: z
      .string()
      .optional()
      .describe('The Markdown file, or - for stdin; an empty page without'),
    parent: z.string().optional().describe('The page to put it under: its id or title'),
    labels: z
      .string()
      .optional()
      .describe(
        'Labels to put on it, by name, comma separated; any the knowledgebase lacks is made',
      ),
    sentFrom: sentFromFlag,
  }),
  output: z.object(createPageOutput).omit({ next: true, url: true }),
  run: async (ctx, input) => {
    const sentFrom = sentFromOf(input.sentFrom);
    const id = await knowledgebaseOf(ctx, input.doc);
    const markdown =
      input.file === undefined ? '' : await withPictures(ctx, await ctx.readInput(input.file));
    const made = await ctx.api.json<CreatePageResponse & { sentFrom?: SentFromAnswer }>(
      knowledgePath(id, 'pages'),
      jsonBody('POST', {
        title: input.title,
        ...(markdown.trim() ? { markdown } : {}),
        ...(input.parent ? { parent: input.parent } : {}),
        ...(sentFrom ? { sentFrom } : {}),
      }),
    );
    const { page, trust, aiWrite } = made;
    // Its labels after the page, as label does (knowledgebase-for-agents.md "Labels for agents").
    const names = (input.labels ?? '')
      .split(',')
      .map((n) => n.trim())
      .filter(Boolean);
    const labelled = names.length
      ? await onceMade(
          {
            made: `page "${page.title}" (${page.tab})`,
            left: 'its labels were not put on it',
            hint: `liveknowledge label ${id} ${page.tab} --add ${JSON.stringify(names.join(','))}`,
          },
          apiRefusalOf,
          () => labelPage(ctx.api, id, page.tab, { add: names }),
        )
      : null;
    return {
      page: page.tab,
      title: page.title,
      ...(page.parent ? { parent: page.parent } : {}),
      verified: trust ?? 'never-verified',
      direct_write: aiWrite === true,
      ...(labelled ? { labels: labelled.labels } : {}),
      ...(made.sentFrom ? { sentFrom: made.sentFrom } : {}),
    };
  },
  text: (o) => [
    `+ page ${named(o)}${o.parent ? ` under ${o.parent}` : ''} · ${o.verified === 'off' ? 'verification off' : 'never verified'}${o.labels?.length ? ` · ${o.labels.join(', ')}` : ''}`,
    ...(o.sentFrom ? [sentFromLine(o.sentFrom)] : []),
  ],
  quiet: (o) => [o.page],
  cli: {
    positionals: ['doc', 'title', 'file'],
    examples: [
      'liveknowledge new Recipes "Lentil Soup" soup.md --parent Dinners --labels Dinner,Vegan',
      'echo "Any day." | liveknowledge new Handbook Hotfixes - --sent-from liveplanner:3f9c2a71',
    ],
    prints: 'the new page’s title and id',
  },
});

export const suggest = defineVerb({
  id: 'suggest',
  summary: 'Suggest an edit to a page',
  description:
    'Suggests a change to a page for an Editor to accept or dismiss: --old is the passage to replace, exactly as read prints it, and --new what replaces it (--new-file for a file, or - for stdin; --new "" removes the passage); without --old the new text is added at the end. Nothing changes until it is accepted. This is how an agent changes a verified page. Needs the suggest scope.',
  behaviour: 'write',
  input: z.object({
    doc: docArg,
    page: pageArg,
    reason: z.string().min(1).describe('Why the page should change, in a sentence'),
    old: z.string().optional().describe('The passage to replace; leave out to append'),
    new: z.string().optional().describe('The Markdown to put there'),
    newFile: z.string().optional().describe('A file holding the new Markdown, or - for stdin'),
  }),
  output: z.object(suggestEditOutput).omit({ next: true, url: true }),
  run: async (ctx, input) => {
    if ((input.new === undefined) === (input.newFile === undefined))
      throw new VerbRefusal({
        status: 400,
        code: 'usage',
        message: 'suggest takes the new text once: --new <text> or --new-file <file>',
        hint: 'liveknowledge suggest <kb> <page> --reason "..." --old "..." --new "..."',
      });
    const id = await knowledgebaseOf(ctx, input.doc);
    const after = await withPictures(ctx, input.new ?? (await ctx.readInput(input.newFile!)));
    const made = await ctx.api.json<SuggestEditResponse>(
      knowledgePath(id, 'pages', input.page, 'suggestions'),
      jsonBody('POST', {
        reason: input.reason,
        after,
        ...(input.old ? { before: input.old } : {}),
      }),
    );
    return {
      suggestion: made.suggestion.id,
      page: made.suggestion.tab,
      title: made.suggestion.title,
      kind: made.suggestion.kind,
      pending: made.pending,
    };
  },
  text: (o) => [
    `+ suggestion ${o.suggestion} on ${named(o)} (${o.kind}) · ${o.pending} waiting for an Editor`,
  ],
  quiet: (o) => [o.suggestion],
  cli: {
    positionals: ['doc', 'page'],
    examples: [
      'liveknowledge suggest Handbook Deploys --reason "Moved in March" --old "on Tuesdays" --new "on Mondays"',
      'liveknowledge suggest Handbook Deploys --reason "No longer true" --old "Never on a Friday." --new ""',
    ],
    prints: 'the suggestion’s id and how many wait',
  },
});

export const write = defineVerb({
  id: 'write',
  summary: 'Write a page directly',
  description:
    'Replaces a page’s writing with a Markdown file (- for stdin), or adds it with --append (under a heading with --after), at once, with no review (![alt](src) as with new); the --cover flags set or remove its cover. Only for an Editor’s credential, as far as AI Editing allows (context prints it); else use suggest.',
  behaviour: 'destructive',
  input: z.object({
    doc: docArg,
    page: pageArg,
    file: z.string().optional().describe('The Markdown file, or - for stdin'),
    append: z.boolean().optional().describe('Add after the last block instead of replacing'),
    after: z.string().optional().describe('With --append: under this heading'),
    ...coverFlags,
    sentFrom: sentFromFlag,
  }),
  output: z.object(writePageOutput).omit({ next: true, url: true }),
  run: async (ctx, input) => {
    const cover = coverOf(input);
    const sentFrom = sentFromOf(input.sentFrom);
    if (input.file === undefined && cover === undefined)
      throw new VerbRefusal({
        status: 400,
        code: 'usage',
        message: 'write needs a Markdown file (or - for stdin), or a cover flag',
        hint: 'liveknowledge write <kb> <page> page.md',
      });
    if (input.after !== undefined && !input.append)
      throw new VerbRefusal({
        status: 400,
        code: 'usage',
        message: '--after goes with --append',
        hint: 'liveknowledge write <kb> <page> more.md --append --after "When we deploy"',
      });
    const id = await knowledgebaseOf(ctx, input.doc);
    const markdown =
      input.file === undefined
        ? undefined
        : await withPictures(ctx, await ctx.readInput(input.file));
    const done = await ctx.api.json<PagesAnswer & { sentFrom?: SentFromAnswer }>(
      knowledgePath(id, 'pages', input.page),
      jsonBody('PUT', {
        ...(markdown !== undefined ? { markdown } : {}),
        ...(input.append ? { mode: 'append' } : {}),
        ...(input.after !== undefined ? { after: input.after } : {}),
        ...(sentFrom ? { sentFrom } : {}),
        ...(cover !== undefined ? { cover } : {}),
      }),
    );
    return {
      page: done.tab.id,
      rev: done.tab.rev,
      lines: done.lines,
      ...(done.sentFrom ? { sentFrom: done.sentFrom } : {}),
    };
  },
  text: (o) => [
    ...o.lines.map((l) => `~ ${l}`),
    ...(o.sentFrom ? [sentFromLine(o.sentFrom)] : []),
    `~ page ${o.page} · rev ${o.rev}`,
  ],
  quiet: (o) => [o.page],
  cli: {
    positionals: ['doc', 'page', 'file'],
    examples: [
      'liveknowledge write Handbook Deploys more.md --append --after "When we deploy"',
      'liveknowledge write Handbook Deploys --cover-gradient theme-dawn',
    ],
    prints: 'what was written, and the page’s new revision',
  },
});

export const move = defineVerb({
  id: 'move',
  summary: 'Move a page in the tree',
  description:
    'Moves a page, with the pages under it, under --parent or to the top level (--top), in front of --before or last. With --before alone it goes where that page is. Links to the page keep working. With the suggest scope it moves a page whose subtree is all never verified; any other page needs the write scope (an Editor’s credential).',
  behaviour: 'write',
  input: z.object({
    doc: docArg,
    page: pageArg,
    parent: z.string().optional().describe('The page to move it under: its id or title'),
    top: z.boolean().optional().describe('Move it to the top level'),
    before: z.string().optional().describe('The page to put it in front of'),
  }),
  output: z.object(movePageOutput).omit({ next: true }),
  run: async (ctx, input) => {
    if (input.parent !== undefined && input.top)
      throw new VerbRefusal({
        status: 400,
        code: 'usage',
        message: 'move takes --parent <page> or --top, not both',
        hint: 'liveknowledge move <kb> <page> --parent <page>',
      });
    if (input.parent === undefined && !input.top && input.before === undefined)
      throw new VerbRefusal({
        status: 400,
        code: 'usage',
        message: 'move needs somewhere to go: --parent <page>, --top or --before <page>',
        hint: 'liveknowledge move <kb> <page> --top',
      });
    const id = await knowledgebaseOf(ctx, input.doc);
    const { page } = await ctx.api.json<MovePageResponse>(
      knowledgePath(id, 'pages', input.page, 'move'),
      jsonBody('POST', {
        ...(input.parent ? { parent: input.parent } : input.top ? { parent: null } : {}),
        ...(input.before ? { before: input.before } : {}),
      }),
    );
    return {
      page: page.tab,
      title: page.title,
      ...(page.parent ? { parent: page.parent } : {}),
      depth: page.depth,
    };
  },
  text: (o) => [
    `~ ${named(o)} is now at depth ${o.depth}${o.parent ? ` under ${o.parent}` : ', at the top level'}`,
  ],
  quiet: (o) => [o.page],
  cli: {
    positionals: ['doc', 'page'],
    examples: [
      'liveknowledge move Handbook Rollbacks --parent Operations',
      'liveknowledge move Handbook Holidays --top --before Deploys',
    ],
    prints: 'where the page is now',
  },
});

export const gap = defineVerb({
  id: 'gap',
  summary: 'Report a question the knowledgebase could not answer',
  description:
    'Records a question the knowledgebase does not answer, so the team sees it under Questions Nobody Could Answer and can write the page. Changes no page; a read-only token may run it.',
  behaviour: 'write',
  input: z.object({
    doc: docArg,
    question: z.array(z.string()).min(1).describe('The question, as it was asked'),
  }),
  output: z.object({ recorded: z.literal(true), question: z.string() }),
  run: async (ctx, input) => {
    const question = input.question.join(' ');
    const id = await knowledgebaseOf(ctx, input.doc);
    await ctx.api.json<{ key: string }>(
      knowledgePath(id, 'questions'),
      jsonBody('POST', { question }),
    );
    return { recorded: true as const, question };
  },
  text: (o) => [`+ recorded: ${o.question}`],
  cli: {
    positionals: ['doc', '...question'],
    examples: [
      'liveknowledge gap Handbook What is our parental leave policy?',
      'liveknowledge gap 3f9c "Who is on call at weekends?"',
    ],
    prints: 'the question recorded',
  },
});

export const knowledgeVerbs: readonly Verb[] = [
  context,
  pages,
  search,
  read,
  newPage,
  suggest,
  write,
  move,
  gap,
] as Verb[];
