// The verbs that make, name, share and remove projects and tabs (docs/specs/015-api/cli.md "Commands"). A new
// project is compiled by POST /api/projects and a new tab is a `replace` changeset on a new tab id (CLI58,
// CLI75), so the CLI never writes a tab whole; names change through their own routes.

import { firstTabTheme, strayTabKey } from '@liveworkspace/agent-verbs/tab-theme';
import { z } from 'zod';
import { ApiError } from '@liveworkspace/api-client';
import type {
  ChangesetReplaceBody,
  ProjectResponse,
  ShareLink,
  TrashedProject,
} from '@liveplanner/api-schema';
import { restorableDaysOf, TRASH_DAYS_PHRASE, trashDaysWords } from '@liveplanner/api-schema';
import { resolveTab } from '../addressing';
import { defineVerb, VerbRefusal, type VerbContext } from '../define';
import { shortestUniquePrefixes } from '@liveworkspace/agent-verbs/refs';
import { classifySource } from '../source-kind';
import { submitChangeset, writeFlags, type WriteFlags } from '../write';
import { fileNewTab, TAB_FOLDER_NAME_MAX } from '@liveworkspace/agent-verbs/tab-folders';
import { onceMade } from '@liveworkspace/agent-verbs/part-way';
import { apiRefusalOf } from '../plan/api-refusal';
import { AGENT_PRODUCT } from '../agent-product';
import { FINISHES, type Finish } from '@liveplanner/project';
import { addTabShape, createProjectTab } from '../mcp/schema';
import { projectDashboard } from '../plan/project-dashboard';
import { unknownThemeText } from '../theme-ids';
import { jsonFileOf, projectOf } from './shared';

const projectArg = z.string().describe('A name, id prefix or liveplanner URL');
const sourceFlags = {
  file: z.string().optional().describe('An elements file to fill it from, or - for stdin'),
  template: z.string().optional().describe('A template kind to build it from'),
};

// A project ref in what a lifecycle verb prints: eight characters of its id, unique in practice and short.
const REF_LENGTH = 8;
const refOf = (id: string) => id.slice(0, REF_LENGTH);
// A request whose answer has no body worth reading (204): its failure still throws the api's error. The answer is
// returned for its headers (a delete's X-Trash-Purge-At).
async function send(ctx: VerbContext, path: string, init: RequestInit): Promise<Response> {
  const res = await ctx.api.fetch(path, init);
  if (!res.ok) throw new ApiError(res.status, await res.text());
  return res;
}

const docPath = (id: string) => `/projects/${encodeURIComponent(id)}`;

// What a new tab is made from: a file's elements, a template, or nothing (an empty tab).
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
      hint: 'expected elements or a replace: liveplanner guide build',
    });
  return source.body.replace!;
}

// How a new tab or plan is painted and drawn: a theme id and a finish, as create_project and add_tab take them.
const lookFlags = {
  theme: z.string().optional().describe('A theme id'),
  finish: z
    .enum(FINISHES as unknown as [Finish, ...Finish[]])
    .optional()
    .describe('How it is drawn'),
};

// A theme no catalogue holds, refused naming the ones there are.
function checkTheme(theme: string | undefined): void {
  const unknown = theme === undefined ? null : unknownThemeText(theme);
  if (unknown)
    throw new VerbRefusal({
      status: 400,
      code: 'usage',
      message: unknown,
      hint: 'for example: --theme forest',
    });
}

const TABS_HINT =
  'for example: [{"name":"Board","template":"kanban"},{"name":"Notes","elements":[]}]; add a dashboard after with liveplanner tab add --dashboard';

// `--tabs file.json`: several tabs, each a template or elements (a dashboard is added after, by tab add, once the
// tabs it shows exist).
async function seededTabsOf(ctx: VerbContext, path: string): Promise<Record<string, unknown>[]> {
  const tabs = await jsonFileOf(
    ctx,
    path,
    z
      .unknown()
      .superRefine((list, c) => {
        const stray = strayTabKey(list, Object.keys(createProjectTab.shape));
        if (stray) c.addIssue({ code: 'custom', message: stray });
      })
      .pipe(z.array(createProjectTab).min(1).max(20)),
    'the --tabs file is not a list of tabs',
    TABS_HINT,
  );
  return tabs.map((t, i) => {
    const alone = t.dashboard
      ? 'a dashboard is added once the plan exists'
      : t.template && t.elements?.length
        ? 'give a template or elements, then add to it with liveplanner edit'
        : null;
    if (alone)
      throw new VerbRefusal({
        status: 400,
        code: 'usage',
        message: `tab ${i + 1}: ${alone}`,
        hint: TABS_HINT,
      });
    const name = t.name ?? `Tab ${i + 1}`;
    return {
      id: ctx.newId(),
      name,
      ...(t.template ? { template: t.template } : { elements: t.elements ?? [] }),
      ...(t.theme ? { theme: t.theme } : {}),
    };
  });
}

const lineOutput = z.object({ text: z.string(), id: z.string() });
const lineText = ({ text }: { text: string }) => [text];
const quietId = ({ id }: { id: string }) => [id];

export const projectCreate = defineVerb({
  id: 'project.create',
  summary: 'Create a plan, empty or from a template or elements',
  description:
    'Creates a plan with one tab, compiled by the api from --template or -f (elements), or several from --tabs; empty without any. Prints its ref, name and link.',
  behaviour: 'write',
  input: z.object({
    name: z.string().min(1).describe('The new plan\u2019s name'),
    tab: z
      .string()
      .optional()
      .describe('The first tab\u2019s name; the plan\u2019s name by default'),
    ...sourceFlags,
    tabs: z
      .string()
      .optional()
      .describe('A JSON file of several tabs, each a name with a template or elements'),
    ...lookFlags,
    markUsed: z
      .boolean()
      .optional()
      .describe('--no-mark-used keeps it out of Most Used and Recent on Home'),
  }),
  output: lineOutput,
  run: async (ctx, input) => {
    checkTheme(input.theme);
    if (
      input.tabs !== undefined &&
      (input.tab !== undefined || input.file !== undefined || input.template !== undefined)
    )
      throw new VerbRefusal({
        status: 400,
        code: 'usage',
        message: 'give --tabs, or --tab with -f or --template, not both',
        hint: TABS_HINT,
      });
    const id = ctx.newId();
    let tabs: Record<string, unknown>[];
    if (input.tabs !== undefined) tabs = await seededTabsOf(ctx, input.tabs);
    else {
      const source = await replaceSourceOf(
        ctx,
        input,
        `liveplanner project create ${JSON.stringify(input.name)}, then liveplanner edit`,
      );
      const { theme: _t, name: _n, ...tabSource } = source;
      tabs = [{ id: ctx.newId(), name: input.tab ?? input.name, ...tabSource }];
    }
    // The plan's theme paints every tab that names none; its finish is every tab's (docs/specs/008-canvas/finish.md).
    tabs = tabs.map((t) => ({
      ...t,
      ...(input.theme && t['theme'] === undefined ? { theme: input.theme } : {}),
      ...(input.finish ? { finish: input.finish } : {}),
    }));
    const { project } = await ctx.api.json<ProjectResponse>('/projects', {
      method: 'POST',
      body: JSON.stringify({
        id,
        name: input.name,
        source: 'cli',
        tabs,
        ...(input.markUsed !== undefined ? { markUsed: input.markUsed } : {}),
      }),
    });
    const made = project.tabs.length;
    return {
      id: project.id,
      text: `+ project ${refOf(project.id)} ${JSON.stringify(project.name)} · ${made} tab${made === 1 ? '' : 's'} · ${ctx.host}/project/${project.id}`,
    };
  },
  text: lineText,
  quiet: quietId,
  cli: {
    positionals: ['name'],
    flags: { file: { short: 'f' } },
    examples: [
      'liveplanner project create "Sprint 14" --template kanban',
      'liveplanner project create "Launch" --tabs tabs.json --theme forest --finish sketch',
    ],
    prints: '+ project <ref> "<name>" · <n> tabs · <link>',
  },
});

export const projectRename = defineVerb({
  id: 'project.rename',
  summary: 'Rename a plan',
  description: 'Gives a plan a new name.',
  behaviour: 'write',
  input: z.object({ project: projectArg, name: z.string().min(1).describe('The new name') }),
  output: lineOutput,
  run: async (ctx, input) => {
    const found = await projectOf(ctx, input.project);
    const { project } = await ctx.api.json<ProjectResponse>(docPath(found.id), {
      method: 'PUT',
      body: JSON.stringify({ name: input.name }),
    });
    return {
      id: found.id,
      text: `~ project ${refOf(found.id)} ${JSON.stringify(found.name)}→${JSON.stringify(project.name)}`,
    };
  },
  text: lineText,
  quiet: quietId,
  cli: {
    positionals: ['project', 'name'],
    examples: [
      'liveplanner project rename "Auth flow" "Sign-in flow"',
      'liveplanner project rename 3f9c "Sign-in flow"',
    ],
    prints: '~ project <ref> "<old>"→"<new>"',
  },
});

export const projectShare = defineVerb({
  id: 'project.share',
  summary: 'Make a share link',
  description:
    'Creates a share link to a plan: participate (default) lets people comment, vote and work cards and Sheet cells without reshaping a board, view lets them only open and read it, edit lets them change anything; none needs sign-in unless --require-sign-in or --domains asks (one rule for every link). Expires never (default), in a week, a month or six months.',
  behaviour: 'write',
  input: z.object({
    project: projectArg,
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
      .describe('only signed-in accounts open the plan\u2019s links, no guests'),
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
    const found = await projectOf(ctx, input.project);
    const { link } = await ctx.api.json<{ link: ShareLink }>(`${docPath(found.id)}/share`, {
      method: 'POST',
      body: JSON.stringify({
        role: input.role,
        expiry: input.expiry,
        ...(input.requireSignIn !== undefined ? { requireSignIn: input.requireSignIn } : {}),
        ...(input.domains !== undefined ? { domains: input.domains } : {}),
      }),
    });
    const url = `${ctx.host}/project/shared?s=${encodeURIComponent(link.code)}`;
    return { text: url, url, role: link.role, expiresAt: link.expiresAt };
  },
  text: lineText,
  quiet: ({ url }) => [url],
  cli: {
    positionals: ['project'],
    examples: [
      'liveplanner project share "Auth flow"',
      'liveplanner project share 3f9c --role edit --expiry week',
    ],
    prints: 'the link',
  },
});

export const projectRm = defineVerb({
  id: 'project.rm',
  summary: `Move a plan to the Trash (${TRASH_DAYS_PHRASE})`,
  description: `Moves a plan to the Trash, where it can be restored for ${TRASH_DAYS_PHRASE} (the space owner's plan).`,
  behaviour: 'destructive',
  input: z.object({ project: projectArg }),
  output: lineOutput,
  run: async (ctx, input) => {
    const found = await projectOf(ctx, input.project);
    const res = await send(ctx, docPath(found.id), { method: 'DELETE' });
    return {
      id: found.id,
      text: `- project ${refOf(found.id)} ${JSON.stringify(found.name)} · in the Trash for ${trashDaysWords(restorableDaysOf(res.headers))} · restore: liveplanner project restore ${found.id}`,
    };
  },
  text: lineText,
  quiet: quietId,
  cli: {
    positionals: ['project'],
    examples: ['liveplanner project rm "Old draft"', 'liveplanner project rm 3f9c'],
    prints: '- project <ref> "<name>" · in the Trash · the restore command',
  },
});

export const projectRestore = defineVerb({
  id: 'project.restore',
  summary: 'Bring a plan back from the Trash',
  description:
    'Restores a plan from the Trash to its folder, or the root of its space when that folder is gone.',
  behaviour: 'write',
  input: z.object({
    project: z.string().describe('A name or id prefix of a plan in the Trash'),
  }),
  output: lineOutput,
  run: async (ctx, input) => {
    const { trash } = await ctx.api.json<{ trash: TrashedProject[] }>('/trash');
    const lower = input.project.toLowerCase();
    const matches = trash.filter(
      (d) =>
        d.id === input.project ||
        (input.project.length >= 4 && d.id.startsWith(input.project)) ||
        d.name.toLowerCase() === lower,
    );
    const refs = shortestUniquePrefixes(trash.map((d) => d.id));
    if (matches.length !== 1)
      throw new VerbRefusal({
        status: 404,
        code: matches.length ? 'ambiguous' : 'not_found',
        message: matches.length
          ? `"${input.project}" matches ${matches.length} plans in the Trash`
          : `nothing in the Trash matches "${input.project}"`,
        lines: (matches.length ? matches : trash.slice(0, 5)).map(
          (d) => `${refs.get(d.id)}  ${JSON.stringify(d.name)}  ${d.teamName ?? 'personal'}`,
        ),
        hint: 'list the Trash with: liveplanner project ls --trash',
      });
    const [doc] = matches;
    await ctx.api.json(`/trash/${encodeURIComponent(doc!.id)}/restore`, { method: 'POST' });
    return {
      id: doc!.id,
      text: `+ project ${refOf(doc!.id)} ${JSON.stringify(doc!.name)} restored`,
    };
  },
  text: lineText,
  quiet: quietId,
  cli: {
    positionals: ['project'],
    examples: ['liveplanner project restore "Old draft"', 'liveplanner project restore 3f9c2a71'],
    prints: '+ project <ref> "<name>" restored',
  },
});

export const tabAdd = defineVerb({
  id: 'tab.add',
  summary: 'Add a tab, empty or from a template or elements',
  description:
    'Adds a tab as one changeset on a new tab: from --template, -f (elements) or --dashboard, else empty. Prints the tab, the result lines and the tab rm that undoes it.',
  behaviour: 'write',
  input: z.object({
    project: projectArg,
    name: z.string().min(1).describe('The new tab\u2019s name'),
    folder: z
      .string()
      .trim()
      .min(1)
      .max(TAB_FOLDER_NAME_MAX)
      .optional()
      .describe('A tab folder: an existing name joins it, a new one starts'),
    ...sourceFlags,
    dashboard: z
      .string()
      .optional()
      .describe('Dashboard JSON: tabs, metrics, fields, charts, notes'),
    ...lookFlags,
    ...writeFlags,
  }),
  output: z.object({
    text: z.string(),
    dryRun: z.boolean(),
    changeset: z.object({ id: z.string(), rev: z.number() }).nullable(),
  }),
  run: async (ctx, input) => {
    checkTheme(input.theme);
    const editHint = `liveplanner tab add ${JSON.stringify(input.project)} ${JSON.stringify(input.name)}, then liveplanner edit`;
    if (input.dashboard !== undefined && (input.file !== undefined || input.template !== undefined))
      throw new VerbRefusal({
        status: 400,
        code: 'usage',
        message: 'a dashboard is given alone, never with -f or --template',
        hint: editHint,
      });
    const dashboardInput =
      input.dashboard !== undefined
        ? await jsonFileOf(
            ctx,
            input.dashboard,
            addTabShape.dashboard,
            'the --dashboard file is not a dashboard',
            'for example: {"tabs":"every","metrics":["count","progress"],"charts":[{"view":"gantt"}]}',
          )
        : undefined;
    const project = await projectOf(ctx, input.project);
    let source: ChangesetReplaceBody;
    if (dashboardInput) {
      // Named as people name them, resolved against the plan's tabs and card types, as add_tab resolves them.
      const resolved = await projectDashboard(ctx.api, project.id, dashboardInput);
      if (!resolved.ok)
        throw new VerbRefusal({
          status: 400,
          code: 'dashboard_invalid',
          message: resolved.message,
          hint: `list the tabs with: liveplanner tab ls ${JSON.stringify(input.project)}`,
        });
      source = { dashboard: resolved.spec };
    } else source = await replaceSourceOf(ctx, input, editHint);
    const target = {
      projectId: project.id,
      tabId: ctx.newId(),
      tabName: input.name,
      project: input.project,
    };
    // No theme named: the plan's own, as add_tab takes it, so the tab matches the others.
    const theme =
      input.theme ??
      source.theme ??
      (await firstTabTheme(ctx.api, `/projects/${encodeURIComponent(project.id)}`, project.tabs));
    // A new tab was read at revision 0 by definition: the base says so, and no copy is needed.
    const response = await submitChangeset(
      ctx,
      target,
      {
        replace: {
          ...source,
          name: input.name,
          ...(theme ? { theme } : {}),
          ...(input.finish ? { finish: input.finish } : {}),
        },
      },
      { ...(input as WriteFlags), base: 0 },
    );
    // Reverting the changeset takes the tab's elements back but leaves the tab, so the footer names what removes it.
    const footer = response.text.replace(
      /revert: liveplanner changeset revert \S+ \S+$/m,
      `undo: liveplanner tab rm ${project.id} ${target.tabId}`,
    );
    // A tab folder files the new tab once it is made (docs/specs/006-project/tab-folders.md "Agents"); a dry run makes none.
    const folder =
      input.folder && !response.dryRun
        ? await onceMade(
            {
              made: `tab ${target.tabId}`,
              left: 'it is in no folder',
              hint: `liveplanner tab folder ${project.id} --tab ${target.tabId} --folder ${JSON.stringify(input.folder)}`,
            },
            apiRefusalOf,
            () => fileNewTab(ctx.api, AGENT_PRODUCT, project.id, target.tabId, input.folder!),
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
    positionals: ['project', 'name'],
    flags: { file: { short: 'f' } },
    examples: [
      'liveplanner tab add "Sprint 14" Roadmap --template project-planner',
      'liveplanner tab add 3f9c Overview --dashboard d.json --theme forest',
    ],
    prints:
      '+ tab <id> "<name>", the result lines, then the revision and the tab rm that undoes it',
  },
});

export const tabRename = defineVerb({
  id: 'tab.rename',
  summary: 'Rename a tab',
  description: 'Gives a tab a new name.',
  behaviour: 'write',
  input: z.object({
    project: projectArg,
    tab: z.string().describe('The tab, by name or id prefix'),
    name: z.string().min(1).describe('The new name'),
  }),
  output: lineOutput,
  run: async (ctx, input) => {
    const project = await projectOf(ctx, input.project);
    const tab = resolveTab(project.tabs, input.tab, input.project, ctx.log);
    const { tab: renamed } = await ctx.api.json<{ tab: { name: string } }>(
      `${docPath(project.id)}/tabs/${encodeURIComponent(tab.id)}/name`,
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
    positionals: ['project', 'tab', 'name'],
    examples: [
      'liveplanner tab rename "Auth flow" Overview Summary',
      'liveplanner tab rename 3f9c tab-2 "Data model"',
    ],
    prints: '~ tab <id> "<old>"→"<new>"',
  },
});

export const tabRm = defineVerb({
  id: 'tab.rm',
  summary: 'Delete a tab',
  description: 'Deletes one tab of a plan; the other tabs stay.',
  behaviour: 'destructive',
  input: z.object({
    project: projectArg,
    tab: z.string().describe('The tab, by name or id prefix'),
  }),
  output: lineOutput,
  run: async (ctx, input) => {
    const project = await projectOf(ctx, input.project);
    const tab = resolveTab(project.tabs, input.tab, input.project, ctx.log);
    await send(ctx, `${docPath(project.id)}/tabs/${encodeURIComponent(tab.id)}`, {
      method: 'DELETE',
    });
    return { id: tab.id, text: `- tab ${tab.id} ${JSON.stringify(tab.name)}` };
  },
  text: lineText,
  quiet: quietId,
  cli: {
    positionals: ['project', 'tab'],
    examples: ['liveplanner tab rm "Auth flow" Scratch', 'liveplanner tab rm 3f9c tab-2'],
    prints: '- tab <id> "<name>"',
  },
});
