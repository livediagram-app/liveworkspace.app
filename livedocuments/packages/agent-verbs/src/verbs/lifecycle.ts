// The verbs that make, name, share and remove documents and tabs (docs/specs/015-api/cli.md "Commands"). A new
// document is compiled by POST /api/documents and a new tab is a `replace` changeset on a new tab id (CLI58,
// CLI75), so the CLI never writes a tab whole; names change through their own routes.

import { firstTabTheme, strayTabKey } from '@liveworkspace/agent-verbs/tab-theme';
import { z } from 'zod';
import { ApiError } from '@liveworkspace/api-client';
import type {
  ChangesetReplaceBody,
  ChangesetResponse,
  DocumentResponse,
  ShareLink,
  TabResponse,
  TrashedDocument,
} from '@livedocuments/api-schema';
import {
  CREATION_INTENT,
  restorableDaysOf,
  TRASH_DAYS_PHRASE,
  trashDaysWords,
} from '@livedocuments/api-schema';
import {
  buildTab,
  FONTS,
  normaliseElements,
  STYLE_RECIPES,
  type Element,
} from '@livedocuments/document';
import { resolveTemplate, templateTabName } from '@livedocuments/templates';
import { resolveTab } from '../addressing';
import { defineVerb, VerbRefusal, type VerbContext } from '../define';
import { shortestUniquePrefixes } from '@liveworkspace/agent-verbs/refs';
import { classifySource } from '../source-kind';
import { submitChangeset, writeFlags, type WriteFlags } from '../write';
import { fileNewTab, TAB_FOLDER_NAME_MAX } from '@liveworkspace/agent-verbs/tab-folders';
import { onceMade } from '@liveworkspace/agent-verbs/part-way';
import { AGENT_PRODUCT } from '../agent-product';
import { apiRefusalOf } from '../api-refusal';
import { documentOf, tabPath } from './shared';
import { addTabShape, createDocumentShape } from '../mcp/schema';
import { changePages } from '../pages/pages-calls';
import type { PageChange } from '@livedocuments/api-schema';

const docArg = z.string().describe('A name, id prefix or livedocuments URL');
const sourceFlags = {
  file: z.string().optional().describe('An elements file (or -); with --template, added to it'),
  template: z.string().optional().describe('A template kind to build it from'),
};
// The look a new tab is made in, as create_document and add_tab take it: their own fields, in short words.
const lookFlags = {
  theme: createDocumentShape.theme.describe('A theme id'),
  finish: createDocumentShape.finish.describe('How it is drawn'),
  layout: createDocumentShape.layout.describe('Lay out the elements, or keep their x/y'),
};

// A document ref in what a lifecycle verb prints: eight characters of its id, unique in practice and short.
const REF_LENGTH = 8;
const refOf = (id: string) => id.slice(0, REF_LENGTH);
// A request whose answer has no body worth reading (204): its failure still throws the api's error. The answer is
// returned for its headers (a delete's X-Trash-Purge-At).
async function send(ctx: VerbContext, path: string, init: RequestInit): Promise<Response> {
  const res = await ctx.api.fetch(path, init);
  if (!res.ok) throw new ApiError(res.status, await res.text());
  return res;
}

const docPath = (id: string) => `/documents/${encodeURIComponent(id)}`;

// What a new tab is made from: a file's elements, a template, or nothing (an empty tab).
// Beside --template, a file's elements are added to the tab the template builds (create_document's and add_tab's
// elements with a template), so the template's own `elements: []` is no source of its own.
async function replaceSourceOf(
  ctx: VerbContext,
  input: { file?: string; template?: string },
  editHint: string,
): Promise<ChangesetReplaceBody> {
  if (input.file === undefined)
    return input.template !== undefined ? { template: input.template } : { elements: [] };
  const read = await fileSourceOf(ctx, input.file, editHint);
  if (input.template === undefined) return read;
  return { ...read, template: input.template };
}

async function fileSourceOf(
  ctx: VerbContext,
  file: string,
  editHint: string,
): Promise<ChangesetReplaceBody> {
  const named = file === '-' ? 'stdin' : file;
  const source = classifySource(await ctx.readInput(file));
  ctx.log(`source ${source.kind}`);
  if (source.kind === 'operations')
    throw new VerbRefusal({
      status: 400,
      code: 'usage',
      message: `${named} holds edit operations, which change a tab that exists`,
      hint: editHint,
    });
  if (source.kind === 'unknown')
    throw new VerbRefusal({
      status: 400,
      code: 'unknown_source',
      message: `can't tell what ${named} holds`,
      hint: 'expected elements: livedocuments guide build',
    });
  return source.body.replace!;
}

const lineOutput = z.object({ text: z.string(), id: z.string() });
const lineText = ({ text }: { text: string }) => [text];
const quietId = ({ id }: { id: string }) => [id];

// A tab of a new document as create_document takes one: a template, elements, or both (the elements added to the
// template's first page), and its own theme.
type NewTab = {
  name?: string;
  template?: string;
  elements?: Record<string, unknown>[];
  theme?: string;
  layout?: 'auto' | 'preserve';
};

const createTabs = createDocumentShape.tabs.unwrap();

const usage = (message: string, hint: string) =>
  new VerbRefusal({ status: 400, code: 'usage', message, hint });

// What --tabs or the one tab's flags and -f hold, checked with create_document's own tab shape.
async function newTabsOf(
  ctx: VerbContext,
  input: { name: string; tab?: string; file?: string; template?: string; tabs?: string },
  editHint: string,
): Promise<NewTab[]> {
  if (input.tabs === undefined) {
    const source = await replaceSourceOf(ctx, input, editHint);
    const one = createTabs.element.safeParse({
      name: input.tab ?? input.name,
      ...(source.template !== undefined ? { template: source.template } : {}),
      ...(source.elements !== undefined ? { elements: source.elements } : {}),
      ...(source.theme !== undefined ? { theme: source.theme } : {}),
    });
    if (!one.success)
      throw usage(issueOf(one.error, ''), 'expected elements: livedocuments guide build');
    return [{ ...one.data, ...(source.layout ? { layout: source.layout } : {}) }];
  }
  const others = (['tab', 'file', 'template'] as const).filter((k) => input[k] !== undefined);
  if (others.length)
    throw usage(
      `--tabs holds every tab: give it without ${others.map((k) => (k === 'file' ? '-f' : `--${k}`)).join(', ')}`,
      editHint,
    );
  let parsed: unknown;
  try {
    parsed = JSON.parse(await ctx.readInput(input.tabs));
  } catch {
    throw usage(
      '--tabs is not JSON',
      'a list: [{"name":"Deck","template":"slide-deck"},{"name":"Notes","elements":[...]}]',
    );
  }
  const stray = strayTabKey(parsed, Object.keys(createTabs.element.shape));
  if (stray)
    throw usage(
      `--tabs ${stray}`,
      'a list of 1 to 20: [{"name","template" or "elements","theme"}]',
    );
  const tabs = createTabs.safeParse(parsed);
  if (!tabs.success)
    throw usage(
      `--tabs ${issueOf(tabs.error, 'tab ')}`,
      'a list of 1 to 20: [{"name","template" or "elements","theme"}]',
    );
  return tabs.data;
}

// The first issue zod found, where: "tab 2 elements.0: ..." (places counted from 1).
function issueOf(error: z.ZodError, item: string): string {
  const [issue] = error.issues;
  const path = issue!.path.map((p, i) =>
    i === 0 && item && typeof p === 'number' ? `${item}${p + 1}` : String(p),
  );
  return `${path.length ? `${path.join(' ')}: ` : ''}${issue!.message}`;
}

// A style or font is checked before anything is made, so a typo never leaves a document in the wrong look.
function lookIssue(look: { style?: string; font?: string }): string | null {
  if (
    look.style !== undefined &&
    look.style !== 'auto' &&
    !STYLE_RECIPES.some((r) => r.id === look.style)
  )
    return `unknown style "${look.style}"; auto or one of: ${STYLE_RECIPES.map((r) => r.id).join(', ')}`;
  if (look.font !== undefined && !FONTS.some((f) => f.id === look.font))
    return `unknown font "${look.font}"; one of: ${FONTS.map((f) => f.id).join(', ')}`;
  return null;
}

// A new tab as POST /documents seeds it: a template compiled by the api in its theme, or elements built as
// create_document and `tab add` build them (near misses put right, laid out, in the theme), so one file makes the same
// tab whichever makes it. The api stores a seeded tab's elements as they come.
function seedOf(
  id: string,
  index: number,
  t: NewTab,
  doc: { theme?: string; layout?: 'auto' | 'preserve' },
): Record<string, unknown> {
  const theme = t.theme ?? doc.theme;
  if (t.template !== undefined) {
    const kind = resolveTemplate(t.template);
    const name = kind ? templateTabName(t.name, kind) : (t.name ?? `Tab ${index + 1}`);
    return { id, name, template: t.template, ...(theme ? { theme } : {}) };
  }
  const name = t.name ?? `Tab ${index + 1}`;
  const elements = t.elements ?? [];
  if (!elements.length && !theme) return { id, name, elements };
  const finished = normaliseElements(elements) as unknown as Element[];
  return buildTab(id, name, finished, t.layout ?? doc.layout, theme);
}

export const documentCreate = defineVerb({
  id: 'document.create',
  summary: 'Create a document, empty or from elements or a template',
  description:
    'Creates a document in your default folder from -f (elements), --template, both, or --tabs (several); empty without any.',
  behaviour: 'write',
  input: z.object({
    name: z.string().min(1).describe('The new document’s name'),
    tab: z.string().optional().describe('The first tab’s name; the document’s name by default'),
    ...sourceFlags,
    tabs: z
      .string()
      .optional()
      .describe('A JSON file (or -) of tabs: {name, template or elements, theme}'),
    ...lookFlags,
    font: z.string().optional().describe('A font id'),
    style: z.string().optional().describe('A whole look: auto, or a recipe id'),
    design: z.string().optional().describe('A page design id, saved:<id>, or auto'),
  }),
  output: lineOutput,
  run: async (ctx, input) => {
    const issue = lookIssue(input);
    if (issue)
      throw new VerbRefusal({
        status: 400,
        code: 'invalid_value',
        message: issue,
        hint: 'see the looks with: livedocuments document create --help',
      });
    const editHint = `livedocuments document create ${JSON.stringify(input.name)}, then livedocuments edit`;
    const given = await newTabsOf(ctx, input, editHint);
    const id = ctx.newId();
    const seeds = given.map((t, i) => seedOf(ctx.newId(), i, t, input));
    const { document } = await ctx.api.json<DocumentResponse>('/documents', {
      method: 'POST',
      // The creation intent files it in the person's default folder, as create_document's does.
      body: JSON.stringify({
        id,
        name: input.name,
        source: 'cli',
        intent: CREATION_INTENT,
        tabs: seeds,
      }),
    });
    const lines = [
      `+ document ${refOf(document.id)} ${JSON.stringify(document.name)} · ${document.tabs.length} tab${document.tabs.length === 1 ? '' : 's'} · ${ctx.host}/document/${document.id}`,
    ];
    const made = `document ${refOf(document.id)}`;
    // Elements given beside a template go onto the tab it built, as add ops (create_document's elements with a
    // template).
    for (const [i, t] of given.entries()) {
      if (t.template === undefined || !t.elements?.length) continue;
      const tabId = seeds[i]!.id as string;
      const elements = t.elements;
      await onceMade(
        {
          made,
          left: `its elements for tab ${JSON.stringify(seeds[i]!.name)} were not added`,
          hint: `add them with: livedocuments edit ${document.id} --tab ${tabId} -f <file>`,
        },
        refusalWordsOf,
        async () => {
          const { tab } = await ctx.api.json<TabResponse>(tabPath(document.id, tabId));
          const target = { documentId: document.id, tabId, tabName: tab.name, doc: document.id };
          await addElements(ctx, target, elements, tab.rev);
        },
      );
    }
    // A style, font, finish or design is every new tab's, as create_document makes them: one page edit a tab.
    const changes = lookChanges(input);
    for (const seed of changes.length ? seeds : []) {
      const restyle = `restyle it with: livedocuments tab style ${document.id}`;
      const done = await onceMade(
        { made, left: 'its look was not set', hint: restyle },
        refusalWordsOf,
        () => changePages(ctx.api, document.id, { tabId: seed.id as string, changes }, 'cli'),
      );
      if (!done.ok)
        throw new VerbRefusal({
          status: 400,
          code: done.code,
          message: `${made} was made, but its look was refused: ${done.message}`,
          hint: restyle,
        });
      lines.push(...done.lines.map((l) => `~ ${seed.name as string}: ${l}`));
    }
    return { id: document.id, text: lines.join('\n') };
  },
  text: lineText,
  quiet: quietId,
  cli: {
    positionals: ['name'],
    flags: { file: { short: 'f' } },
    examples: [
      'livedocuments document create "Shop" -f arch.json --layout auto',
      'livedocuments document create "Launch" --tabs tabs.json --theme forest',
    ],
    prints: '+ document <ref> "<name>" · <n> tabs · <link>, then any restyle',
  },
});

// The page changes a new tab's look takes: tab_style for a style, font or finish (a theme beside a style wins over
// the recipe's; alone it was given to the tab as it was made), and tab_design for a design.
function lookChanges(look: {
  style?: string;
  theme?: string;
  font?: string;
  finish?: 'flexible' | 'professional' | 'sketch' | 'marker';
  design?: string;
}): PageChange[] {
  const style = {
    ...(look.style !== undefined ? { style: look.style } : {}),
    ...(look.font !== undefined ? { font: look.font } : {}),
    ...(look.finish !== undefined ? { finish: look.finish } : {}),
  };
  return [
    ...(Object.keys(style).length
      ? [
          {
            op: 'tab_style',
            ...style,
            ...(look.style !== undefined && look.theme ? { theme: look.theme } : {}),
          } as PageChange,
        ]
      : []),
    ...(look.design !== undefined
      ? [
          {
            op: 'tab_design',
            design: look.design === 'auto' ? 'auto' : { id: look.design },
          } as PageChange,
        ]
      : []),
  ];
}

// A refusal in the api's own words where it gave some, else as agents read it; null for a failure that is no
// refusal (a 5xx), which throws as it is.
function refusalWordsOf(err: unknown): { code: string; message: string } | null {
  const known = apiRefusalOf(err);
  if (!known || !(err instanceof ApiError)) return known;
  let body: { message?: unknown } = {};
  try {
    body = JSON.parse(err.body) as typeof body;
  } catch {
    /* not JSON: the generic words */
  }
  return typeof body.message === 'string' ? { code: known.code, message: body.message } : known;
}

// Elements added to a tab a template built, as one changeset of add ops on the revision it was made at.
function addElements(
  ctx: VerbContext,
  target: { documentId: string; tabId: string; tabName: string; doc: string },
  elements: readonly Record<string, unknown>[],
  rev: number,
): Promise<ChangesetResponse> {
  return submitChangeset(
    ctx,
    target,
    { operations: elements.map((element) => ({ op: 'add', element })) },
    { base: rev },
  );
}

export const documentRename = defineVerb({
  id: 'document.rename',
  summary: 'Rename a document',
  description: 'Gives a document a new name.',
  behaviour: 'write',
  input: z.object({ doc: docArg, name: z.string().min(1).describe('The new name') }),
  output: lineOutput,
  run: async (ctx, input) => {
    const found = await documentOf(ctx, input.doc);
    const { document } = await ctx.api.json<DocumentResponse>(docPath(found.id), {
      method: 'PUT',
      body: JSON.stringify({ name: input.name }),
    });
    return {
      id: found.id,
      text: `~ document ${refOf(found.id)} ${JSON.stringify(found.name)}→${JSON.stringify(document.name)}`,
    };
  },
  text: lineText,
  quiet: quietId,
  cli: {
    positionals: ['doc', 'name'],
    examples: [
      'livedocuments document rename "Launch deck" "Launch plan"',
      'livedocuments document rename 3f9c "Launch plan"',
    ],
    prints: '~ document <ref> "<old>"→"<new>"',
  },
});

export const documentShare = defineVerb({
  id: 'document.share',
  summary: 'Make a share link',
  description:
    'Creates a share link to a document: participate (default) lets people edit text and comment, but not add, move or restyle anything, view lets them only open and read it, edit lets them change anything; none needs sign-in unless --require-sign-in or --domains asks (one rule for every link). Expires never (default), in a week, a month or six months.',
  behaviour: 'write',
  input: z.object({
    doc: docArg,
    role: z
      .enum(['view', 'participate', 'edit'])
      .default('participate')
      .describe('view, participate or edit'),
    expiry: z
      .enum(['never', 'week', 'month', 'sixMonths'])
      .default('never')
      .describe('never, week, month or sixMonths'),
    requireSignIn: z
      .boolean()
      .optional()
      .describe('only signed-in accounts open the document\u2019s links, no guests'),
    domains: z
      .string()
      .max(8000)
      .optional()
      .describe('only accounts at these email domains, space or comma separated (implies sign-in)'),
  }),
  output: z.object({
    text: z.string(),
    url: z.string(),
    role: z.string(),
    expiresAt: z.number().nullable(),
  }),
  run: async (ctx, input) => {
    const found = await documentOf(ctx, input.doc);
    const { link } = await ctx.api.json<{ link: ShareLink }>(`${docPath(found.id)}/share`, {
      method: 'POST',
      body: JSON.stringify({
        role: input.role,
        expiry: input.expiry,
        ...(input.requireSignIn !== undefined ? { requireSignIn: input.requireSignIn } : {}),
        ...(input.domains !== undefined ? { domains: input.domains } : {}),
      }),
    });
    const url = `${ctx.host}/document/shared?s=${encodeURIComponent(link.code)}`;
    return { text: url, url, role: link.role, expiresAt: link.expiresAt };
  },
  text: lineText,
  quiet: ({ url }) => [url],
  cli: {
    positionals: ['doc'],
    examples: [
      'livedocuments document share "Launch deck"',
      'livedocuments document share 3f9c --role edit --expiry week',
    ],
    prints: 'the link',
  },
});

export const documentRm = defineVerb({
  id: 'document.rm',
  summary: `Move a document to the Trash (${TRASH_DAYS_PHRASE})`,
  description: `Moves a document to the Trash, where it can be restored for ${TRASH_DAYS_PHRASE} (the space owner's plan).`,
  behaviour: 'destructive',
  input: z.object({ doc: docArg }),
  output: lineOutput,
  run: async (ctx, input) => {
    const found = await documentOf(ctx, input.doc);
    const res = await send(ctx, docPath(found.id), { method: 'DELETE' });
    return {
      id: found.id,
      text: `- document ${refOf(found.id)} ${JSON.stringify(found.name)} · in the Trash for ${trashDaysWords(restorableDaysOf(res.headers))} · restore: livedocuments document restore ${found.id}`,
    };
  },
  text: lineText,
  quiet: quietId,
  cli: {
    positionals: ['doc'],
    examples: ['livedocuments document rm "Old draft"', 'livedocuments document rm 3f9c'],
    prints: '- document <ref> "<name>" · in the Trash · the restore command',
  },
});

export const documentRestore = defineVerb({
  id: 'document.restore',
  summary: 'Bring a document back from the Trash',
  description:
    'Restores a document from the Trash to its folder, or the root of its space when that folder is gone.',
  behaviour: 'write',
  input: z.object({ doc: z.string().describe('A name or id prefix of a document in the Trash') }),
  output: lineOutput,
  run: async (ctx, input) => {
    const { trash } = await ctx.api.json<{ trash: TrashedDocument[] }>('/trash');
    const lower = input.doc.toLowerCase();
    const matches = trash.filter(
      (d) =>
        d.id === input.doc ||
        (input.doc.length >= 4 && d.id.startsWith(input.doc)) ||
        d.name.toLowerCase() === lower,
    );
    const refs = shortestUniquePrefixes(trash.map((d) => d.id));
    if (matches.length !== 1)
      throw new VerbRefusal({
        status: 404,
        code: matches.length ? 'ambiguous' : 'not_found',
        message: matches.length
          ? `"${input.doc}" matches ${matches.length} documents in the Trash`
          : `nothing in the Trash matches "${input.doc}"`,
        lines: (matches.length ? matches : trash.slice(0, 5)).map(
          (d) => `${refs.get(d.id)}  ${JSON.stringify(d.name)}  ${d.teamName ?? 'personal'}`,
        ),
        hint: 'livedocuments document ls --trash',
      });
    const [doc] = matches;
    await ctx.api.json(`/trash/${encodeURIComponent(doc!.id)}/restore`, { method: 'POST' });
    return {
      id: doc!.id,
      text: `+ document ${refOf(doc!.id)} ${JSON.stringify(doc!.name)} restored`,
    };
  },
  text: lineText,
  quiet: quietId,
  cli: {
    positionals: ['doc'],
    examples: [
      'livedocuments document restore "Old draft"',
      'livedocuments document restore 3f9c2a71',
    ],
    prints: '+ document <ref> "<name>" restored',
  },
});

export const tabAdd = defineVerb({
  id: 'tab.add',
  summary: 'Add a tab, empty or from elements or a template',
  description:
    'Adds a tab as one changeset, from -f (elements), --template or both (the elements added to it); empty without any.',
  behaviour: 'write',
  input: z.object({
    doc: docArg,
    name: z.string().min(1).describe('The new tab\u2019s name'),
    folder: z
      .string()
      .trim()
      .min(1)
      .max(TAB_FOLDER_NAME_MAX)
      .optional()
      .describe('A tab folder to put it in, new or existing'),
    ...sourceFlags,
    theme: addTabShape.theme.describe('A theme id'),
    finish: lookFlags.finish,
    layout: lookFlags.layout,
    ...writeFlags,
  }),
  output: z.object({
    text: z.string(),
    dryRun: z.boolean(),
    changeset: z.object({ id: z.string(), rev: z.number() }).nullable(),
  }),
  run: async (ctx, input) => {
    const document = await documentOf(ctx, input.doc);
    const source = await replaceSourceOf(
      ctx,
      input,
      `livedocuments tab add ${JSON.stringify(input.doc)} ${JSON.stringify(input.name)}, then livedocuments edit`,
    );
    const target = {
      documentId: document.id,
      tabId: ctx.newId(),
      tabName: input.name,
      doc: input.doc,
    };
    // Beside a template, the file's elements are added to what it built, in a changeset of their own.
    const { elements: extra, ...built } = source;
    const replace: ChangesetReplaceBody = {
      ...(source.template !== undefined ? built : source),
      ...(input.layout ? { layout: input.layout } : {}),
      ...(input.finish ? { finish: input.finish } : {}),
      name: input.name,
    };
    // No theme named: the document's own, as add_tab takes it, so the tab matches the others.
    const theme =
      input.theme ??
      replace.theme ??
      (await firstTabTheme(
        ctx.api,
        `/documents/${encodeURIComponent(document.id)}`,
        document.tabs,
      ));
    if (theme) replace.theme = theme;
    // A new tab was read at revision 0 by definition: the base says so, and no copy is needed.
    let response = await submitChangeset(
      ctx,
      target,
      { replace },
      { ...(input as WriteFlags), base: 0 },
    );
    if (source.template !== undefined && extra?.length && response.changeset)
      response = await onceMade(
        {
          made: `tab ${target.tabId}`,
          left: 'its elements were not added',
          hint: `add them with: livedocuments edit ${document.id} --tab ${target.tabId} -f <file>`,
        },
        refusalWordsOf,
        () => addElements(ctx, target, extra as Record<string, unknown>[], response.changeset!.rev),
      );
    // Reverting the changeset takes the tab's elements back but leaves the tab, so the footer names what removes it.
    const footer = response.text.replace(
      /revert: livedocuments changeset revert \S+ \S+$/m,
      `undo: livedocuments tab rm ${document.id} ${target.tabId}`,
    );
    // A tab folder files the new tab once it is made (docs/specs/006-document/tab-folders.md "Agents"); a dry run makes none.
    const folder =
      input.folder && !response.dryRun
        ? await onceMade(
            {
              made: `tab ${target.tabId}`,
              left: 'it is in no folder',
              hint: `livedocuments tab folder ${document.id} --tab ${target.tabId} --folder ${JSON.stringify(input.folder)}`,
            },
            apiRefusalOf,
            () => fileNewTab(ctx.api, AGENT_PRODUCT, document.id, target.tabId, input.folder!),
          )
        : null;
    return {
      // The tab first, as `tab rename` names it: an empty tab has no element lines, so this is all that says which.
      text: `+ tab ${target.tabId} ${JSON.stringify(input.name)}${folder ? ` in ${JSON.stringify(folder)}` : ''}\n${footer}`,
      dryRun: response.dryRun,
      changeset: response.changeset && { id: response.changeset.id, rev: response.changeset.rev },
    };
  },
  text: lineText,
  quiet: ({ changeset }) => (changeset ? [changeset.id] : []),
  cli: {
    positionals: ['doc', 'name'],
    flags: { file: { short: 'f' } },
    examples: [
      'livedocuments tab add "Launch deck" Details -f details.json',
      'livedocuments tab add 3f9c Deck --template blank-slide-deck',
    ],
    prints:
      '+ tab <id> "<name>", the result lines, then the revision, lint verdict and the tab rm that undoes it',
  },
});

export const tabRename = defineVerb({
  id: 'tab.rename',
  summary: 'Rename a tab',
  description: 'Gives a tab a new name.',
  behaviour: 'write',
  input: z.object({
    doc: docArg,
    tab: z.string().describe('The tab, by name or id prefix'),
    name: z.string().min(1).describe('The new name'),
  }),
  output: lineOutput,
  run: async (ctx, input) => {
    const document = await documentOf(ctx, input.doc);
    const tab = resolveTab(document.tabs, input.tab, input.doc, ctx.log);
    const { tab: renamed } = await ctx.api.json<{ tab: { name: string } }>(
      `${docPath(document.id)}/tabs/${encodeURIComponent(tab.id)}/name`,
      {
        method: 'PUT',
        body: JSON.stringify({ name: input.name }),
      },
    );
    return {
      id: tab.id,
      text: `~ tab ${tab.id} ${JSON.stringify(tab.name)}→${JSON.stringify(renamed.name)}`,
    };
  },
  text: lineText,
  quiet: quietId,
  cli: {
    positionals: ['doc', 'tab', 'name'],
    examples: [
      'livedocuments tab rename "Launch deck" Overview Summary',
      'livedocuments tab rename 3f9c tab-2 "Speaker notes"',
    ],
    prints: '~ tab <id> "<old>"→"<new>"',
  },
});

export const tabRm = defineVerb({
  id: 'tab.rm',
  summary: 'Delete a tab',
  description: 'Deletes one tab of a document; the other tabs stay.',
  behaviour: 'destructive',
  input: z.object({ doc: docArg, tab: z.string().describe('The tab, by name or id prefix') }),
  output: lineOutput,
  run: async (ctx, input) => {
    const document = await documentOf(ctx, input.doc);
    const tab = resolveTab(document.tabs, input.tab, input.doc, ctx.log);
    await send(ctx, `${docPath(document.id)}/tabs/${encodeURIComponent(tab.id)}`, {
      method: 'DELETE',
    });
    return { id: tab.id, text: `- tab ${tab.id} ${JSON.stringify(tab.name)}` };
  },
  text: lineText,
  quiet: quietId,
  cli: {
    positionals: ['doc', 'tab'],
    examples: ['livedocuments tab rm "Launch deck" Scratch', 'livedocuments tab rm 3f9c tab-2'],
    prints: '- tab <id> "<name>"',
  },
});
