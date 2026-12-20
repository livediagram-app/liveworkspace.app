// The verbs that make, name, share and remove designs and tabs (docs/specs/015-api/cli.md "Commands"). A new
// design is compiled by POST /api/designs and a new tab is a `replace` changeset on a new tab id (CLI58,
// CLI75), so the CLI never writes a tab whole; names change through their own routes.

import { firstTabTheme, strayTabKey } from '@liveworkspace/agent-verbs/tab-theme';
import { z } from 'zod';
import { ApiError } from '@liveworkspace/api-client';
import type {
  ChangesetReplaceBody,
  DesignResponse,
  ShareLink,
  TrashedDesign,
} from '@livesite/api-schema';
import { restorableDaysOf, TRASH_DAYS_PHRASE, trashDaysWords } from '@livesite/api-schema';
import { resolveTab } from '../addressing';
import { defineVerb, VerbRefusal, type VerbContext } from '../define';
import { shortestUniquePrefixes } from '@liveworkspace/agent-verbs/refs';
import { classifySource } from '../source-kind';
import { submitChangeset, writeFlags, type WriteFlags } from '../write';
import { fileNewTab, TAB_FOLDER_NAME_MAX } from '@liveworkspace/agent-verbs/tab-folders';
import { AGENT_PRODUCT } from '../agent-product';
import { designOf } from './shared';
import type { Finish } from '@livesite/design';
import { addTabShape, createDesignShape, createDesignTab } from '../mcp/schema';
import { resolveTemplate, templateTabName } from '@livesite/templates';

const docArg = z.string().describe('A name, id prefix or livesite URL');
const sourceFlags = {
  file: z.string().optional().describe('An elements file to fill it from, or - for stdin'),
  template: z.string().optional().describe('A template kind to build it from'),
};
// How a new tab is drawn, checked by the MCP's own schemas (create_design's and add_tab's).
const styleFlags = {
  theme: createDesignShape.theme.describe('A theme id, such as ocean'),
  finish: createDesignShape.finish.describe('How it is drawn'),
};
const MAX_TABS = 20;
const createTabs = z.array(createDesignTab).min(1).max(MAX_TABS);

// A design ref in what a lifecycle verb prints: eight characters of its id, unique in practice and short.
const REF_LENGTH = 8;
const refOf = (id: string) => id.slice(0, REF_LENGTH);
// A request whose answer has no body worth reading (204): its failure still throws the api's error. The answer is
// returned for its headers (a delete's X-Trash-Purge-At).
async function send(ctx: VerbContext, path: string, init: RequestInit): Promise<Response> {
  const res = await ctx.api.fetch(path, init);
  if (!res.ok) throw new ApiError(res.status, await res.text());
  return res;
}

const docPath = (id: string) => `/designs/${encodeURIComponent(id)}`;

const usage = (message: string, hint: string) =>
  new VerbRefusal({ status: 400, code: 'usage', message, hint });

// What a new tab is made from: a file's elements, a template, or nothing (an empty tab).
async function replaceSourceOf(
  ctx: VerbContext,
  input: { file?: string; template?: string },
  editHint: string,
): Promise<ChangesetReplaceBody> {
  if (input.file !== undefined && input.template !== undefined)
    throw usage('give -f or --template, not both', editHint);
  if (input.template !== undefined) return { template: input.template };
  if (input.file === undefined) return { elements: [] };
  return fileSourceOf(ctx, input.file, editHint);
}

// What an elements file holds, as a replace body: its elements, and any layout, theme or finish it names.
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
      hint: 'expected elements: livesite guide build',
    });
  return source.body.replace!;
}

const lineOutput = z.object({ text: z.string(), id: z.string() });
const lineText = ({ text }: { text: string }) => [text];
const quietId = ({ id }: { id: string }) => [id];

// The tab -f, --template and the flags make, compiled by the api in its theme, layout and finish; the file's elements
// go onto the template when both are given, as create_design adds them.
async function oneTabOf(
  ctx: VerbContext,
  input: { name: string; tab?: string; file?: string; template?: string } & StyleFlags,
  hint: string,
) {
  const { name: _n, ...given } =
    input.file === undefined ? {} : await fileSourceOf(ctx, input.file, hint);
  const template = input.template ?? given.template;
  return {
    id: ctx.newId(),
    name: input.tab ?? input.name,
    ...given,
    ...(template !== undefined ? { template } : {}),
    ...(template === undefined && given.elements === undefined ? { elements: [] } : {}),
    ...styleOf(input, given),
    compile: true,
  };
}

type StyleFlags = { theme?: string; finish?: Finish };
// The flags win over what the file names.
const styleOf = (flags: StyleFlags, given: StyleFlags) => {
  const theme = flags.theme ?? given.theme;
  const finish = flags.finish ?? given.finish;
  return { ...(theme ? { theme } : {}), ...(finish ? { finish } : {}) };
};

// The tabs a --tabs file lists, each shaped as one of create_design's tabs and checked by its schema.
async function tabsFileOf(ctx: VerbContext, file: string, flags: StyleFlags, hint: string) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await ctx.readInput(file));
  } catch {
    throw new VerbRefusal({
      status: 400,
      code: 'invalid_value',
      message: '--tabs is not JSON',
      hint,
    });
  }
  const list = Array.isArray(parsed) ? parsed : [parsed];
  const stray = strayTabKey(list, Object.keys(createDesignTab.shape));
  if (stray)
    throw new VerbRefusal({ status: 400, code: 'invalid_value', message: `--tabs ${stray}`, hint });
  const checked = createTabs.safeParse(list);
  if (!checked.success)
    throw new VerbRefusal({
      status: 400,
      code: 'invalid_value',
      // In the words create_design's own check prints: where, then what.
      message: checked.error.issues
        .map((i) => `--tabs${i.path.length ? ` ${i.path.join('.')}` : ''}: ${i.message}`)
        .join('; '),
      hint,
    });
  return checked.data.map((t, i) => {
    const kind = t.template ? resolveTemplate(t.template) : null;
    const elements = t.elements ?? (t.template === undefined ? [] : undefined);
    return {
      id: ctx.newId(),
      name: kind ? templateTabName(t.name, kind) : (t.name ?? `Tab ${i + 1}`),
      ...(t.template !== undefined ? { template: t.template } : {}),
      ...(elements !== undefined ? { elements } : {}),
      ...styleOf({ theme: t.theme ?? flags.theme, finish: flags.finish }, {}),
      compile: true,
    };
  });
}

export const designCreate = defineVerb({
  id: 'site.create',
  summary: 'Create a site, empty or from elements or a template',
  description: `Creates a site, compiled by the api: one tab from -f (elements) or --template (a site: a site template's id, or a template kind's closest site), empty without either, or up to ${MAX_TABS} tabs from --tabs (a JSON list of {name, elements, template, theme}). Prints its ref, name and link.`,
  behaviour: 'write',
  input: z.object({
    name: z.string().min(1).describe('The new site\u2019s name'),
    tab: z
      .string()
      .optional()
      .describe('The first tab\u2019s name; the site\u2019s name by default'),
    ...sourceFlags,
    tabs: z.string().optional().describe('A JSON file of tabs, or - for stdin'),
    ...styleFlags,
  }),
  output: lineOutput,
  run: async (ctx, input) => {
    const hint = `livesite site create ${JSON.stringify(input.name)}, then livesite edit`;
    if (
      input.tabs !== undefined &&
      [input.file, input.template, input.tab].some((v) => v !== undefined)
    )
      throw usage('give --tabs, or -f, --template and --tab, not both', hint);
    const id = ctx.newId();
    const tabs =
      input.tabs !== undefined
        ? await tabsFileOf(ctx, input.tabs, input, hint)
        : [await oneTabOf(ctx, input, hint)];
    const { design } = await ctx.api.json<DesignResponse>('/designs', {
      method: 'POST',
      body: JSON.stringify({ id, name: input.name, source: 'cli', tabs }),
    });
    const count = design.tabs.length;
    return {
      id: design.id,
      text: `+ site ${refOf(design.id)} ${JSON.stringify(design.name)} · ${count} tab${count === 1 ? '' : 's'} · ${ctx.host}/design/${design.id}`,
    };
  },
  text: lineText,
  quiet: quietId,
  cli: {
    positionals: ['name'],
    flags: { file: { short: 'f' } },
    examples: [
      'livesite site create "Shop" -f screens.json --theme ocean --finish sketch',
      'livesite site create "Launch" --tabs tabs.json',
    ],
    prints: '+ site <ref> "<name>" · <n> tabs · <link>',
  },
});

export const designRename = defineVerb({
  id: 'site.rename',
  summary: 'Rename a site',
  description: 'Gives a site a new name.',
  behaviour: 'write',
  input: z.object({ site: docArg, name: z.string().min(1).describe('The new name') }),
  output: lineOutput,
  run: async (ctx, input) => {
    const found = await designOf(ctx, input.site);
    const { design } = await ctx.api.json<DesignResponse>(docPath(found.id), {
      method: 'PUT',
      body: JSON.stringify({ name: input.name }),
    });
    return {
      id: found.id,
      text: `~ site ${refOf(found.id)} ${JSON.stringify(found.name)}→${JSON.stringify(design.name)}`,
    };
  },
  text: lineText,
  quiet: quietId,
  cli: {
    positionals: ['site', 'name'],
    examples: [
      'livesite site rename "Coffee shop" "Sign-in flow"',
      'livesite site rename 3f9c "Sign-in flow"',
    ],
    prints: '~ site <ref> "<old>"→"<new>"',
  },
});

export const designShare = defineVerb({
  id: 'site.share',
  summary: 'Make a share link',
  description:
    'Creates a share link to a site: participate (default) lets people comment, react and add stickies and text without reshaping it, view lets them only open and read it, edit lets them change anything; none needs sign-in unless --require-sign-in or --domains asks (one rule for every link). Expires never (default), in a week, a month or six months.',
  behaviour: 'write',
  input: z.object({
    site: docArg,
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
      .describe('only signed-in accounts open the site\u2019s links, no guests'),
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
    const found = await designOf(ctx, input.site);
    const { link } = await ctx.api.json<{ link: ShareLink }>(`${docPath(found.id)}/share`, {
      method: 'POST',
      body: JSON.stringify({
        role: input.role,
        expiry: input.expiry,
        ...(input.requireSignIn !== undefined ? { requireSignIn: input.requireSignIn } : {}),
        ...(input.domains !== undefined ? { domains: input.domains } : {}),
      }),
    });
    const url = `${ctx.host}/design/shared?s=${encodeURIComponent(link.code)}`;
    return { text: url, url, role: link.role, expiresAt: link.expiresAt };
  },
  text: lineText,
  quiet: ({ url }) => [url],
  cli: {
    positionals: ['site'],
    examples: [
      'livesite site share "Coffee shop"',
      'livesite site share 3f9c --role edit --expiry week',
    ],
    prints: 'the link',
  },
});

export const designRm = defineVerb({
  id: 'site.rm',
  summary: `Move a site to the Trash (${TRASH_DAYS_PHRASE})`,
  description: `Moves a site to the Trash, where it can be restored for ${TRASH_DAYS_PHRASE} (the space owner's plan).`,
  behaviour: 'destructive',
  input: z.object({ site: docArg }),
  output: lineOutput,
  run: async (ctx, input) => {
    const found = await designOf(ctx, input.site);
    const res = await send(ctx, docPath(found.id), { method: 'DELETE' });
    return {
      id: found.id,
      text: `- site ${refOf(found.id)} ${JSON.stringify(found.name)} · in the Trash for ${trashDaysWords(restorableDaysOf(res.headers))} · restore: livesite site restore ${found.id}`,
    };
  },
  text: lineText,
  quiet: quietId,
  cli: {
    positionals: ['site'],
    examples: ['livesite site rm "Old draft"', 'livesite site rm 3f9c'],
    prints: '- site <ref> "<name>" · in the Trash · the restore command',
  },
});

export const designRestore = defineVerb({
  id: 'site.restore',
  summary: 'Bring a site back from the Trash',
  description:
    'Restores a site from the Trash to its folder, or the root of its space when that folder is gone.',
  behaviour: 'write',
  input: z.object({ site: z.string().describe('A name or id prefix of a site in the Trash') }),
  output: lineOutput,
  run: async (ctx, input) => {
    const { trash } = await ctx.api.json<{ trash: TrashedDesign[] }>('/trash');
    const lower = input.site.toLowerCase();
    const matches = trash.filter(
      (d) =>
        d.id === input.site ||
        (input.site.length >= 4 && d.id.startsWith(input.site)) ||
        d.name.toLowerCase() === lower,
    );
    const refs = shortestUniquePrefixes(trash.map((d) => d.id));
    if (matches.length !== 1)
      throw new VerbRefusal({
        status: 404,
        code: matches.length ? 'ambiguous' : 'not_found',
        message: matches.length
          ? `"${input.site}" matches ${matches.length} sites in the Trash`
          : `nothing in the Trash matches "${input.site}"`,
        lines: (matches.length ? matches : trash.slice(0, 5)).map(
          (d) => `${refs.get(d.id)}  ${JSON.stringify(d.name)}  ${d.teamName ?? 'personal'}`,
        ),
        hint: 'livesite site ls --trash',
      });
    const [site] = matches;
    await ctx.api.json(`/trash/${encodeURIComponent(site!.id)}/restore`, { method: 'POST' });
    return {
      id: site!.id,
      text: `+ site ${refOf(site!.id)} ${JSON.stringify(site!.name)} restored`,
    };
  },
  text: lineText,
  quiet: quietId,
  cli: {
    positionals: ['site'],
    examples: ['livesite site restore "Old draft"', 'livesite site restore 3f9c2a71'],
    prints: '+ site <ref> "<name>" restored',
  },
});

export const tabAdd = defineVerb({
  id: 'tab.add',
  summary: 'Add a tab, empty or from elements or a template',
  description:
    "Adds a tab as one changeset, from -f (elements) or --template, else empty; the flags win over the file's.",
  behaviour: 'write',
  input: z.object({
    site: docArg,
    name: z.string().min(1).describe('The new tab\u2019s name'),
    folder: z
      .string()
      .trim()
      .min(1)
      .max(TAB_FOLDER_NAME_MAX)
      .optional()
      .describe('A tab folder to put it in: an existing name joins it, a new name starts one'),
    ...sourceFlags,
    ...styleFlags,
    layout: addTabShape.layout.describe('preserve keeps x and y'),
    ...writeFlags,
  }),
  output: z.object({
    text: z.string(),
    dryRun: z.boolean(),
    changeset: z.object({ id: z.string(), rev: z.number() }).nullable(),
  }),
  run: async (ctx, input) => {
    const design = await designOf(ctx, input.site);
    const source = await replaceSourceOf(
      ctx,
      input,
      `livesite tab add ${JSON.stringify(input.site)} ${JSON.stringify(input.name)}, then livesite edit`,
    );
    const target = {
      designId: design.id,
      tabId: ctx.newId(),
      tabName: input.name,
      site: input.site,
    };
    // No theme named: the design's own, as add_tab takes it, so the tab matches the others.
    const look = styleOf(input, source);
    const theme =
      look.theme ??
      source.theme ??
      (await firstTabTheme(ctx.api, `/designs/${encodeURIComponent(design.id)}`, design.tabs));
    // A new tab was read at revision 0 by definition: the base says so, and no copy is needed.
    const response = await submitChangeset(
      ctx,
      target,
      {
        replace: {
          ...source,
          ...look,
          ...(theme ? { theme } : {}),
          ...(input.layout ? { layout: input.layout } : {}),
          name: input.name,
        },
      },
      { ...(input as WriteFlags), base: 0 },
    );
    // Reverting the changeset takes the tab's elements back but leaves the tab, so the footer names what removes it.
    const footer = response.text.replace(
      /revert: livesite changeset revert \S+ \S+$/m,
      `undo: livesite tab rm ${design.id} ${target.tabId}`,
    );
    // A tab folder files the new tab once it is made (docs/specs/006-design/tab-folders.md "Agents"); a dry run makes none.
    const folder =
      input.folder && !response.dryRun
        ? await fileNewTab(ctx.api, AGENT_PRODUCT, design.id, target.tabId, input.folder)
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
    positionals: ['site', 'name'],
    flags: { file: { short: 'f' } },
    examples: [
      'livesite tab add Shop Pricing -f pricing.json',
      'livesite tab add 3f9c Phone --template blank-wireframe-phone --theme ocean --finish sketch',
    ],
    prints: '+ tab <id> "<name>", the result lines, then the footer with the tab rm that undoes it',
  },
});

export const tabRename = defineVerb({
  id: 'tab.rename',
  summary: 'Rename a tab',
  description: 'Gives a tab a new name.',
  behaviour: 'write',
  input: z.object({
    site: docArg,
    tab: z.string().describe('The tab, by name or id prefix'),
    name: z.string().min(1).describe('The new name'),
  }),
  output: lineOutput,
  run: async (ctx, input) => {
    const design = await designOf(ctx, input.site);
    const tab = resolveTab(design.tabs, input.tab, input.site, ctx.log);
    const { tab: renamed } = await ctx.api.json<{ tab: { name: string } }>(
      `${docPath(design.id)}/tabs/${encodeURIComponent(tab.id)}/name`,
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
    positionals: ['site', 'tab', 'name'],
    examples: [
      'livesite tab rename "Coffee shop" Overview Summary',
      'livesite tab rename 3f9c tab-2 "Data model"',
    ],
    prints: '~ tab <id> "<old>"→"<new>"',
  },
});

export const tabRm = defineVerb({
  id: 'tab.rm',
  summary: 'Delete a tab',
  description: 'Deletes one tab of a site; the other tabs stay.',
  behaviour: 'destructive',
  input: z.object({ site: docArg, tab: z.string().describe('The tab, by name or id prefix') }),
  output: lineOutput,
  run: async (ctx, input) => {
    const design = await designOf(ctx, input.site);
    const tab = resolveTab(design.tabs, input.tab, input.site, ctx.log);
    await send(ctx, `${docPath(design.id)}/tabs/${encodeURIComponent(tab.id)}`, {
      method: 'DELETE',
    });
    return { id: tab.id, text: `- tab ${tab.id} ${JSON.stringify(tab.name)}` };
  },
  text: lineText,
  quiet: quietId,
  cli: {
    positionals: ['site', 'tab'],
    examples: ['livesite tab rm "Coffee shop" Scratch', 'livesite tab rm 3f9c tab-2'],
    prints: '- tab <id> "<name>"',
  },
});
