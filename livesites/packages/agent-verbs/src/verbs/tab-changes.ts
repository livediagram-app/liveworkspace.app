// What `page set` (pages.ts) and `site change` (site-model.ts) share: the tab a command names, its `--changes` list
// read from a file or stdin, and a refusal that names the change it is in.
import type { z } from 'zod';
import { resolveTab } from '../addressing';
import { VerbRefusal, type VerbContext } from '../define';
import { siteItemOf } from './shared';

// The site, and the tab named (by name or id prefix) when one is.
export async function siteAndTabOf(ctx: VerbContext, site: string, tab: string | undefined) {
  const siteItem = await siteItemOf(ctx, site);
  const tabId = tab ? resolveTab(siteItem.tabs, tab, site, ctx.log).id : undefined;
  return { siteId: siteItem.id, tabId };
}

export const changeRefusalText = (r: { change?: number; message: string }): string =>
  r.change === undefined ? r.message : `change ${r.change + 1}: ${r.message}`;

// A JSON list of changes (one alone is a list of one), checked by the MCP tool's own schema, so a mistake is named by
// the change and field it is in; the api then reads each one strictly too.
export async function changesFrom<T>(
  ctx: VerbContext,
  source: string,
  takes: { schema: z.ZodType<T[]>; max: number; noun: string; hint: string },
): Promise<T[]> {
  const invalid = (message: string) =>
    new VerbRefusal({ status: 400, code: 'invalid_value', message, hint: takes.hint });
  let parsed: unknown;
  try {
    parsed = JSON.parse(await ctx.readInput(source));
  } catch {
    throw invalid('--changes is not JSON');
  }
  const list = Array.isArray(parsed) ? parsed : [parsed];
  if (list.length === 0 || list.length > takes.max)
    throw invalid(`--changes holds 1 to ${takes.max} ${takes.noun} changes`);
  const checked = takes.schema.safeParse(list);
  if (!checked.success)
    throw invalid(
      checked.error.issues
        .map((i) => {
          const [at, ...field] = i.path;
          return `change ${Number(at) + 1}${field.length ? ` ${field.join('.')}` : ''}: ${i.message}`;
        })
        .join('; '),
    );
  return checked.data;
}
