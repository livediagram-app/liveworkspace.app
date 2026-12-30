// The verbs that make, name, share and remove sites (docs/specs/015-api/cli.md "Commands"). A new site is compiled
// by POST /api/sites with its one tab (CLI75), so the CLI never writes a tab whole; a name changes through its own
// route. No verb makes, renames, files or deletes a tab: a site has one (cli.md "One tab", RETIRED_VERBS).

import { z } from 'zod';
import { ApiError } from '@liveworkspace/api-client';
import type { SiteResponse, ShareLink, TrashedSite } from '@livesites/api-schema';
import { restorableDaysOf, TRASH_DAYS_PHRASE, trashDaysWords } from '@livesites/api-schema';
import { defineVerb, VerbRefusal, type VerbContext } from '../define';
import { shortestUniquePrefixes } from '@liveworkspace/agent-verbs/refs';
import { siteItemOf } from './shared';
import { createSiteShape } from '../mcp/schema';

const docArg = z.string().describe('A name, id prefix or livesites URL');
// How the new tab is drawn, checked by the MCP's own schema (create_site's).
const styleFlags = {
  theme: createSiteShape.theme.describe('A theme id, such as ocean'),
  finish: createSiteShape.finish.describe('How it is drawn'),
};

// A site ref in what a lifecycle verb prints: eight characters of its id, unique in practice and short.
const REF_LENGTH = 8;
const refOf = (id: string) => id.slice(0, REF_LENGTH);
// A request whose answer has no body worth reading (204): its failure still throws the api's error. The answer is
// returned for its headers (a delete's X-Trash-Purge-At).
async function send(ctx: VerbContext, path: string, init: RequestInit): Promise<Response> {
  const res = await ctx.api.fetch(path, init);
  if (!res.ok) throw new ApiError(res.status, await res.text());
  return res;
}

const docPath = (id: string) => `/sites/${encodeURIComponent(id)}`;

const lineOutput = z.object({ text: z.string(), id: z.string() });
const lineText = ({ text }: { text: string }) => [text];
const quietId = ({ id }: { id: string }) => [id];

export const siteCreate = defineVerb({
  id: 'site.create',
  summary: 'Create a site, from a template or empty',
  description:
    'Creates a site: its one tab, named for the site, from --template (an id from template ls), or empty, for site start to begin. Prints its ref, name and link.',
  behaviour: 'write',
  input: z.object({
    name: z.string().min(1).describe('The new site\u2019s name'),
    template: z.string().optional().describe('A site template id, from template ls'),
    ...styleFlags,
  }),
  output: lineOutput,
  run: async (ctx, input) => {
    const { name, template, theme, finish } = input;
    const id = ctx.newId();
    const tab = {
      id: ctx.newId(),
      name,
      ...(template === undefined ? {} : { template }),
      ...(theme === undefined ? {} : { theme }),
      ...(finish === undefined ? {} : { finish }),
      compile: true,
    };
    const { site: siteItem } = await ctx.api.json<SiteResponse>('/sites', {
      method: 'POST',
      body: JSON.stringify({ id, name, source: 'cli', tabs: [tab] }),
    });
    const count = siteItem.tabs.length;
    return {
      id: siteItem.id,
      text: `+ site ${refOf(siteItem.id)} ${JSON.stringify(siteItem.name)} · ${count} tab${count === 1 ? '' : 's'} · ${ctx.host}/site/${siteItem.id}`,
    };
  },
  text: lineText,
  quiet: quietId,
  cli: {
    positionals: ['name'],
    examples: ['livesites site create "Bakery" --template bakery', 'livesites site create "Shop"'],
    prints: '+ site <ref> "<name>" · 1 tab · <link>',
  },
});

export const siteRename = defineVerb({
  id: 'site.rename',
  summary: 'Rename a site',
  description: 'Gives a site a new name.',
  behaviour: 'write',
  input: z.object({ site: docArg, name: z.string().min(1).describe('The new name') }),
  output: lineOutput,
  run: async (ctx, input) => {
    const found = await siteItemOf(ctx, input.site);
    const { site: siteItem } = await ctx.api.json<SiteResponse>(docPath(found.id), {
      method: 'PUT',
      body: JSON.stringify({ name: input.name }),
    });
    return {
      id: found.id,
      text: `~ site ${refOf(found.id)} ${JSON.stringify(found.name)}→${JSON.stringify(siteItem.name)}`,
    };
  },
  text: lineText,
  quiet: quietId,
  cli: {
    positionals: ['site', 'name'],
    examples: [
      'livesites site rename "Coffee shop" "Sign-in flow"',
      'livesites site rename 3f9c "Sign-in flow"',
    ],
    prints: '~ site <ref> "<old>"→"<new>"',
  },
});

export const siteShare = defineVerb({
  id: 'site.share',
  summary: 'Make a share link',
  description:
    'Creates a share link to a site: participate (default) lets people comment and react without changing it, view lets them only open and read it, edit lets them change anything; none needs sign-in unless --require-sign-in or --domains asks (one rule for every link). Expires never (default), in a week, a month or six months.',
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
    const found = await siteItemOf(ctx, input.site);
    const { link } = await ctx.api.json<{ link: ShareLink }>(`${docPath(found.id)}/share`, {
      method: 'POST',
      body: JSON.stringify({
        role: input.role,
        expiry: input.expiry,
        ...(input.requireSignIn !== undefined ? { requireSignIn: input.requireSignIn } : {}),
        ...(input.domains !== undefined ? { domains: input.domains } : {}),
      }),
    });
    const url = `${ctx.host}/site/shared?s=${encodeURIComponent(link.code)}`;
    return { text: url, url, role: link.role, expiresAt: link.expiresAt };
  },
  text: lineText,
  quiet: ({ url }) => [url],
  cli: {
    positionals: ['site'],
    examples: [
      'livesites site share "Coffee shop"',
      'livesites site share 3f9c --role edit --expiry week',
    ],
    prints: 'the link',
  },
});

export const siteRm = defineVerb({
  id: 'site.rm',
  summary: `Move a site to the Trash (${TRASH_DAYS_PHRASE})`,
  description: `Moves a site to the Trash, where it can be restored for ${TRASH_DAYS_PHRASE} (the space owner's plan).`,
  behaviour: 'destructive',
  input: z.object({ site: docArg }),
  output: lineOutput,
  run: async (ctx, input) => {
    const found = await siteItemOf(ctx, input.site);
    const res = await send(ctx, docPath(found.id), { method: 'DELETE' });
    return {
      id: found.id,
      text: `- site ${refOf(found.id)} ${JSON.stringify(found.name)} · in the Trash for ${trashDaysWords(restorableDaysOf(res.headers))} · restore: livesites site restore ${found.id}`,
    };
  },
  text: lineText,
  quiet: quietId,
  cli: {
    positionals: ['site'],
    examples: ['livesites site rm "Old draft"', 'livesites site rm 3f9c'],
    prints: '- site <ref> "<name>" · in the Trash · the restore command',
  },
});

export const siteRestore = defineVerb({
  id: 'site.restore',
  summary: 'Bring a site back from the Trash',
  description:
    'Restores a site from the Trash to its folder, or the root of its space when that folder is gone.',
  behaviour: 'write',
  input: z.object({ site: z.string().describe('A name or id prefix of a site in the Trash') }),
  output: lineOutput,
  run: async (ctx, input) => {
    const { trash } = await ctx.api.json<{ trash: TrashedSite[] }>('/trash');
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
        hint: 'livesites site ls --trash',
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
    examples: ['livesites site restore "Old draft"', 'livesites site restore 3f9c2a71'],
    prints: '+ site <ref> "<name>" restored',
  },
});
