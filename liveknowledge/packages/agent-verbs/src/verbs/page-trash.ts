// The page Trash on the command line (docs/specs/024-agents/knowledgebase-for-agents.md "CLI"): `trash` moves a page
// and every page under it in, or with no page lists the Trash; `restore` brings a page back with its subpages. The
// CLI's form of trash_page, list_page_trash and restore_page, one request each to the same routes. Neither deletes a
// page for good: the api refuses a token that door, and no command calls it.
import { z } from 'zod';
import {
  PAGE_TRASH_DAYS,
  trashDaysLeft,
  type PageRestoreResponse,
  type PageTrashResponse,
  type TrashedPage,
  type TrashPagesResponse,
} from '@liveknowledge/api-schema';
import { resolveDocument } from '../addressing';
import { defineVerb, VerbRefusal, type Verb, type VerbContext } from '../define';
import { jsonBody, knowledgePath } from '../knowledge';

const docArg = z.string().describe('The knowledgebase: a name, id prefix or liveknowledge URL');

async function knowledgebaseOf(ctx: VerbContext, doc: string): Promise<string> {
  const resolved = await resolveDocument(ctx.api, doc, ctx.host, ctx.log);
  if (resolved.shareCode) ctx.useShareCode(resolved.shareCode);
  return resolved.id;
}

const trashPath = (id: string, ...rest: string[]) => knowledgePath(id, 'trash', ...rest);

// A word as a shell reads it back: quoted when it holds anything but letters, digits and -_.
const shellWord = (word: string) => (/^[\w.-]+$/.test(word) ? word : JSON.stringify(word));

const subpagesWords = (n: number) =>
  n === 0 ? '' : ` and ${n} ${n === 1 ? 'subpage' : 'subpages'}`;

/** The trashed page `named` names: its id or id prefix, or its title when one trashed page alone has it. */
export function trashedPageNamed(
  pages: readonly TrashedPage[],
  named: string,
  kb = '<kb>',
): { id: string; name: string } {
  const rows = pages.flatMap((p) => [{ id: p.id, name: p.name }, ...p.subpages]);
  const byId = rows.filter((r) => r.id === named);
  if (byId.length === 1) return byId[0]!;
  const lower = named.toLowerCase();
  const byPrefix = named.length >= 4 ? rows.filter((r) => r.id.startsWith(lower)) : [];
  if (byPrefix.length === 1) return byPrefix[0]!;
  const byTitle = rows.filter((r) => r.name.toLowerCase() === lower);
  if (byTitle.length === 1) return byTitle[0]!;
  const many = byTitle.length > 1 ? byTitle : byPrefix;
  throw new VerbRefusal({
    status: many.length > 1 ? 400 : 404,
    code: many.length > 1 ? 'ambiguous' : 'not_in_trash',
    message:
      many.length > 1
        ? `"${named}" names ${many.length} pages in the page Trash: name one by its id`
        : `no page "${named}" in the page Trash`,
    lines: many.map((r) => `${r.id}  "${r.name}"`),
    hint: `list the page Trash with: liveknowledge trash ${shellWord(kb)}`,
  });
}

const trashedRow = z.object({
  page: z.string(),
  title: z.string(),
  subpages: z.array(z.object({ page: z.string(), title: z.string() })),
  deletedBy: z.string().nullable(),
  deletedAt: z.string(),
  daysLeft: z.number(),
});

export const trash = defineVerb({
  id: 'trash',
  summary: 'Move a page to the page Trash, or list the Trash',
  description:
    `With a page, moves it and every page under it to the knowledgebase's page Trash, where restore brings them back for ${PAGE_TRASH_DAYS} days. ` +
    'With no page, lists the page Trash: each page with the subpages that went with it, who deleted it, when, and the days left. ' +
    'Moving a page needs the write scope (an Editor’s credential). No command deletes a page for good: a person does that in the editor.',
  behaviour: 'write',
  input: z.object({
    doc: docArg,
    page: z
      .string()
      .optional()
      .describe('The page to move: its id, or its title when one page alone has it'),
  }),
  output: z.object({
    moved: z
      .object({
        page: z.string(),
        title: z.string(),
        trashed: z.array(z.string()),
        subpages: z.number(),
      })
      .optional(),
    pages: z.array(trashedRow).optional(),
    // The knowledgebase as it was named, for the restore line.
    kb: z.string(),
  }),
  run: async (ctx, input) => {
    const id = await knowledgebaseOf(ctx, input.doc);
    if (input.page !== undefined) {
      const moved = await ctx.api.json<TrashPagesResponse>(
        trashPath(id, input.page),
        jsonBody('POST', {}),
      );
      return { moved, kb: input.doc };
    }
    const { pages } = await ctx.api.json<PageTrashResponse>(trashPath(id));
    const now = ctx.now();
    return {
      kb: input.doc,
      pages: pages.map((p) => ({
        page: p.id,
        title: p.name,
        subpages: p.subpages.map((s) => ({ page: s.id, title: s.name })),
        deletedBy: p.trashedBy,
        deletedAt: new Date(p.trashedAt).toISOString(),
        daysLeft: trashDaysLeft(p.trashedAt, now),
      })),
    };
  },
  text: ({ moved, pages, kb }) =>
    moved
      ? [
          `- "${moved.title}" (${moved.page})${subpagesWords(moved.subpages)} to the page Trash · restore: liveknowledge restore ${shellWord(kb)} ${moved.page}`,
        ]
      : (pages ?? []).length === 0
        ? ['the page Trash is empty']
        : (pages ?? []).flatMap((p) => [
            `${p.page}  "${p.title}"${subpagesWords(p.subpages.length)} · deleted ${p.deletedAt.slice(0, 10)}${p.deletedBy ? ` by ${p.deletedBy}` : ''} · ${p.daysLeft} ${p.daysLeft === 1 ? 'day' : 'days'} left`,
            ...p.subpages.map((s) => `  ${s.page}  "${s.title}"`),
          ]),
  quiet: ({ moved, pages }) => (moved ? moved.trashed : (pages ?? []).map((p) => p.page)),
  cli: {
    positionals: ['doc', 'page'],
    examples: ['liveknowledge trash Handbook "Old process"', 'liveknowledge trash Handbook'],
    prints: 'the page moved and its subpages, or the page Trash, a page a line',
  },
});

export const restore = defineVerb({
  id: 'restore',
  summary: 'Bring a page back from the page Trash',
  description:
    'Brings a page back from the page Trash with the subpages that went with it, where it stood, or at the top level when its old parent is gone. Needs the write scope.',
  behaviour: 'write',
  input: z.object({
    doc: docArg,
    page: z
      .string()
      .describe(
        'The page in the Trash: its id, id prefix, or its title when one trashed page alone has it',
      ),
  }),
  output: z.object({ restored: z.array(z.string()), topLevel: z.boolean(), title: z.string() }),
  run: async (ctx, input) => {
    const id = await knowledgebaseOf(ctx, input.doc);
    const { pages } = await ctx.api.json<PageTrashResponse>(trashPath(id));
    const page = trashedPageNamed(pages, input.page, input.doc);
    const back = await ctx.api.json<PageRestoreResponse>(
      trashPath(id, page.id, 'restore'),
      jsonBody('POST', {}),
    );
    return { ...back, title: page.name };
  },
  text: (o) => [
    `+ "${o.title}"${subpagesWords(o.restored.length - 1)} restored${o.topLevel ? ' at the top level: its old parent is gone' : ' where it stood'}`,
  ],
  quiet: (o) => o.restored,
  cli: {
    positionals: ['doc', 'page'],
    examples: [
      'liveknowledge restore Handbook "Old process"',
      'liveknowledge restore Handbook 3f9c2a71',
    ],
    prints: 'the page restored and where',
  },
});

export const pageTrashVerbs: readonly Verb[] = [trash, restore] as Verb[];
