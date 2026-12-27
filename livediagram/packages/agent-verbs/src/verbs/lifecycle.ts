// The verbs that make, name, share and remove documents and tabs (docs/specs/015-api/cli.md "Commands"). A new
// document is compiled by POST /api/documents and a new tab is a `replace` changeset on a new tab id (CLI58,
// CLI75), so the CLI never writes a tab whole; names change through their own routes.

import { firstTabTheme } from '@liveworkspace/agent-verbs/tab-theme';
import { z } from 'zod';
import { ApiError } from '@liveworkspace/api-client';
import type {
  ChangesetReplaceBody,
  DocumentResponse,
  ShareLink,
  TrashedDocument,
} from '@livediagram/api-schema';
import { restorableDaysOf, TRASH_DAYS_PHRASE, trashDaysWords } from '@livediagram/api-schema';
import { resolveTab } from '../addressing';
import { defineVerb, VerbRefusal, type VerbContext } from '../define';
import { shortestUniquePrefixes } from '@liveworkspace/agent-verbs/refs';
import { classifySource, sayPlantUml } from '../source-kind';
import { answerText, submitChangeset, writeFlags, type WriteFlags } from '../write';
import { fileNewTab, TAB_FOLDER_NAME_MAX } from '@liveworkspace/agent-verbs/tab-folders';
import { onceMade } from '@liveworkspace/agent-verbs/part-way';
import { apiRefusalOf } from '../api-refusal';
import { AGENT_PRODUCT } from '../agent-product';
import { documentOf } from './shared';
import {
  askedLook,
  dressed,
  drawFlags,
  elementsTab,
  laidOut,
  sayLeftOut,
  lookFlags,
  lookOf,
} from './new-tab';
import { tabsOfFile } from './new-tabs-file';

const docArg = z.string().describe('A name, id prefix or livediagram URL');
const sourceFlags = {
  file: z
    .string()
    .optional()
    .describe('A graph, Mermaid, PlantUML or elements file, or - for stdin'),
  template: z.string().optional().describe('A template kind to build it from'),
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

// What a new tab is made from: a file's graph, Mermaid, PlantUML or elements, a template, or nothing (an empty tab).
async function replaceSourceOf(
  ctx: VerbContext,
  input: { file?: string; template?: string },
  editHint: string,
): Promise<ChangesetReplaceBody> {
  if (input.file !== undefined && input.template !== undefined)
    throw new VerbRefusal({
      status: 400,
      code: 'usage',
      message: 'give -f or --template, not both',
      hint: editHint,
    });
  if (input.template !== undefined) return { template: input.template };
  if (input.file === undefined) return { elements: [] };
  const named = input.file === '-' ? 'stdin' : input.file;
  const source = classifySource(await ctx.readInput(input.file));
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
      hint: 'expected a graph, Mermaid, PlantUML or elements: livediagram guide build',
    });
  sayPlantUml(ctx, source, named, 'livediagram guide build');
  return source.body.replace!;
}

const lineOutput = z.object({ text: z.string(), id: z.string() });
const lineText = ({ text }: { text: string }) => [text];
const quietId = ({ id }: { id: string }) => [id];

export const documentCreate = defineVerb({
  id: 'document.create',
  summary: 'Create a document, empty or from a graph, Mermaid, elements or a template',
  description:
    'Creates a document with one tab from -f (a graph, Mermaid, PlantUML or elements) or --template, empty without either, or with several from --tabs. Prints its ref, name and link.',
  behaviour: 'write',
  input: z.object({
    name: z.string().min(1).describe('The new document\u2019s name'),
    tab: z
      .string()
      .optional()
      .describe('The first tab\u2019s name; the document\u2019s name by default'),
    ...sourceFlags,
    tabs: z
      .string()
      .optional()
      .describe('A JSON file of tabs, each { name, graph | mermaid | elements | template }'),
    ...lookFlags,
    ...drawFlags,
  }),
  output: lineOutput,
  run: async (ctx, input) => {
    const id = ctx.newId();
    const hint = `livediagram document create ${JSON.stringify(input.name)}, then livediagram edit`;
    if (
      input.tabs !== undefined &&
      (input.file !== undefined || input.template !== undefined || input.tab !== undefined)
    )
      throw new VerbRefusal({
        status: 400,
        code: 'usage',
        message: 'give --tabs, or --tab with -f or --template, not both',
        hint,
      });
    // One tab from -f or --template, or several from --tabs, each as create_document takes it.
    const single = input.tabs === undefined ? await replaceSourceOf(ctx, input, hint) : undefined;
    const given = single
      ? [{ name: input.tab ?? single.name ?? input.name, body: single, own: false }]
      : await tabsOfFile(ctx, input.tabs!);
    // A `{ replace }` file's own look and layout count, the flags winning.
    const asked = askedLook(input, single);
    const look = lookOf(ctx, asked, given);
    const seeded = given.map(({ name, body, own }) => {
      const tabId = ctx.newId();
      sayLeftOut(ctx, body, name);
      const chosen = body.template !== undefined ? look.template : look.drawn;
      // A tab of --tabs that names its theme keeps it, as create_document's do.
      const theme = own && body.theme ? body.theme : chosen.theme;
      const ready = dressed(laidOut(ctx, body, input, name), {
        ...chosen,
        ...(theme ? { theme } : {}),
      });
      // Elements asked to be laid out or dressed are compiled here; the api seeds the rest as they come.
      if (ready.elements && (ready.layout || ready.theme || ready.finish || ready.font))
        return elementsTab(tabId, name, ready);
      const { layout: _l, name: _n, ...seed } = ready;
      return { id: tabId, name, ...seed };
    });
    const { document } = await ctx.api.json<DocumentResponse>('/documents', {
      method: 'POST',
      body: JSON.stringify({ id, name: input.name, source: 'cli', tabs: seeded }),
    });
    const tabs = document.tabs.length;
    return {
      id: document.id,
      text: `+ document ${refOf(document.id)} ${JSON.stringify(document.name)} · ${tabs} tab${tabs === 1 ? '' : 's'} · ${ctx.host}/document/${document.id}`,
    };
  },
  text: lineText,
  quiet: quietId,
  cli: {
    positionals: ['name'],
    flags: { file: { short: 'f' } },
    examples: [
      'livediagram document create "Shop" -f arch.json --style auto',
      'livediagram document create "Retro" --template start-stop-continue',
    ],
    prints: '+ document <ref> "<name>" · <n> tabs · <link>',
  },
});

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
      'livediagram document rename "Auth flow" "Sign-in flow"',
      'livediagram document rename 3f9c "Sign-in flow"',
    ],
    prints: '~ document <ref> "<old>"→"<new>"',
  },
});

export const documentShare = defineVerb({
  id: 'document.share',
  summary: 'Make a share link',
  description:
    'Creates a share link to a document: participate (default) lets people comment, add stickies, write and vote without reshaping it, view lets them only open and read it, edit lets them change anything; none needs sign-in unless --require-sign-in or --domains asks (one rule for every link). Expires never (default), in a week, a month or six months.',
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
      'livediagram document share "Auth flow"',
      'livediagram document share 3f9c --role edit --expiry week',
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
      text: `- document ${refOf(found.id)} ${JSON.stringify(found.name)} · in the Trash for ${trashDaysWords(restorableDaysOf(res.headers))} · restore: livediagram document restore ${found.id}`,
    };
  },
  text: lineText,
  quiet: quietId,
  cli: {
    positionals: ['doc'],
    examples: ['livediagram document rm "Old draft"', 'livediagram document rm 3f9c'],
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
        hint: 'livediagram document ls --trash',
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
    examples: ['livediagram document restore "Old draft"', 'livediagram document restore 3f9c2a71'],
    prints: '+ document <ref> "<name>" restored',
  },
});

export const tabAdd = defineVerb({
  id: 'tab.add',
  summary: 'Add a tab, empty or from a graph, Mermaid, elements or a template',
  description:
    'Adds a tab as one changeset, filled from -f (a graph, Mermaid, PlantUML or elements) or --template; empty without either.',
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
      .describe('A tab folder to file it in, started if new'),
    ...sourceFlags,
    ...lookFlags,
    ...drawFlags,
    // A new tab has no revision to base on, so no --base or --strict.
    dryRun: writeFlags.dryRun,
    summary: writeFlags.summary,
    waitHeld: writeFlags.waitHeld,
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
      `livediagram tab add ${JSON.stringify(input.doc)} ${JSON.stringify(input.name)}, then livediagram edit`,
    );
    const asked = askedLook(input, source);
    // No theme or look named: the document's own, so the tab matches the others.
    const theme =
      asked.theme === undefined && asked.style === undefined
        ? await firstTabTheme(
            ctx.api,
            `/documents/${encodeURIComponent(document.id)}`,
            document.tabs,
          )
        : undefined;
    const look = lookOf(ctx, theme ? { ...asked, theme } : asked, [
      { name: input.name, body: source },
    ]);
    const body = dressed(
      laidOut(ctx, source, input, input.name),
      source.template !== undefined ? look.template : look.drawn,
    );
    const target = {
      documentId: document.id,
      tabId: ctx.newId(),
      tabName: input.name,
      doc: input.doc,
    };
    // A new tab was read at revision 0 by definition: the base says so, and no copy is needed.
    const response = await submitChangeset(
      ctx,
      target,
      { replace: { ...body, name: input.name } },
      { ...(input as WriteFlags), base: 0 },
    );
    // Reverting the changeset takes the tab's elements back but leaves the tab, so the footer names what removes it.
    const footer = answerText(response).replace(
      /revert: livediagram changeset revert \S+ \S+$/m,
      `undo: livediagram tab rm ${document.id} ${target.tabId}`,
    );
    // A tab folder files the new tab once it is made (docs/specs/006-document/tab-folders.md "Agents"); a dry run makes none.
    const folder =
      input.folder && !response.dryRun
        ? await onceMade(
            {
              made: `tab ${target.tabId}`,
              left: 'it is in no folder',
              hint: `livediagram tab folder ${document.id} --tab ${target.tabId} --folder ${JSON.stringify(input.folder)}`,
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
      'livediagram tab add "Auth flow" Details -f detail.mmd',
      'livediagram tab add 3f9c Risks --template swot',
    ],
    prints: '+ tab <id> "<name>", the result lines, then the tab rm that undoes it',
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
      'livediagram tab rename "Auth flow" Overview Summary',
      'livediagram tab rename 3f9c tab-2 "Data model"',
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
    examples: ['livediagram tab rm "Auth flow" Scratch', 'livediagram tab rm 3f9c tab-2'],
    prints: '- tab <id> "<name>"',
  },
});
