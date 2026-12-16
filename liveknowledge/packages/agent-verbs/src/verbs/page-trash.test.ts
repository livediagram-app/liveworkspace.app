import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { VerbRefusal, type Verb, type VerbContext } from '../define';
import { contextOf, DOC_A, fakeApi } from '../testing/fake-api';
import { restore, trash, trashedPageNamed } from './page-trash';

// The page Trash on the command line (docs/specs/024-agents/knowledgebase-for-agents.md "CLI"): trash moves a page in
// or lists the Trash, restore brings one back, each one request to the routes trash_page and restore_page call.

const base = `/documents/${DOC_A}`;
const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 7);
const TRASHED = [
  {
    id: 'aaaa0001',
    name: 'Old process',
    trashedAt: NOW - 2 * DAY,
    trashedBy: 'Sam',
    subpages: [{ id: 'aaaa0002', name: 'Steps' }],
  },
  { id: 'bbbb0003', name: 'Holidays', trashedAt: NOW - DAY, trashedBy: null, subpages: [] },
];

function setup(routes: Record<string, unknown>) {
  const sent: string[] = [];
  const recording = Object.fromEntries(
    Object.entries(routes).map(([path, answer]) => [
      path,
      async (request: Request) => {
        sent.push(`${request.method} ${new URL(request.url).pathname.replace(/^\/api/, '')}`);
        return Response.json(answer);
      },
    ]),
  );
  const api = fakeApi({ [base]: { document: { id: DOC_A, name: 'Handbook' } }, ...recording });
  const ctx = contextOf(api, [], []) as unknown as VerbContext;
  (ctx as { now: () => number }).now = () => NOW;
  return { ctx, sent };
}

const run = <I extends z.ZodObject, O extends z.ZodType>(
  verb: Verb<I, O>,
  ctx: VerbContext,
  input: z.infer<I>,
) => verb.run!(ctx, input);

describe('trash', () => {
  it('moves a page and the pages under it in, and says how to bring them back', async () => {
    const moved = {
      page: 'aaaa0001',
      title: 'Old process',
      trashed: ['aaaa0001', 'aaaa0002'],
      subpages: 1,
    };
    const { ctx, sent } = setup({ [`${base}/trash/Old%20process`]: moved });
    const out = await run(trash, ctx, { doc: DOC_A, page: 'Old process' });
    expect(sent).toEqual([`POST ${base}/trash/Old%20process`]);
    expect(trash.text!(out)).toEqual([
      `- "Old process" (aaaa0001) and 1 subpage to the page Trash · restore: liveknowledge restore ${DOC_A} aaaa0001`,
    ]);
    expect(trash.quiet!(out)).toEqual(['aaaa0001', 'aaaa0002']);
  });

  it('lists the Trash with no page: who, when, days left, the subpages under each', async () => {
    const { ctx } = setup({ [`${base}/trash`]: { pages: TRASHED } });
    const out = await run(trash, ctx, { doc: DOC_A });
    const lines = trash.text!(out);
    expect(lines[0]).toMatch(
      /^aaaa0001 {2}"Old process" and 1 subpage · deleted 2026-12-05 by Sam · \d+ days left$/,
    );
    expect(lines[1]).toBe('  aaaa0002  "Steps"');
    expect(lines[2]).toMatch(/^bbbb0003 {2}"Holidays" · deleted 2026-12-06 · \d+ days left$/);
  });

  it('lists one day left in the singular, and quiet prints each page id', async () => {
    const { ctx } = setup({
      [`${base}/trash`]: { pages: [{ ...TRASHED[1]!, trashedAt: NOW - 29 * DAY }] },
    });
    const out = await run(trash, ctx, { doc: DOC_A });
    expect(trash.text!(out)[0]).toMatch(/ · 1 day left$/);
    expect(trash.quiet!(out)).toEqual(['bbbb0003']);
  });

  it('names a knowledgebase with spaces quoted in the restore line', async () => {
    const moved = { page: 'p1', title: 'Solo', trashed: ['p1', 'p2', 'p3'], subpages: 2 };
    const { ctx } = setup({ [`${base}/trash/p1`]: moved });
    const out = await run(trash, ctx, { doc: DOC_A, page: 'p1' });
    expect(trash.text!({ ...out, kb: 'Team handbook' })).toEqual([
      '- "Solo" (p1) and 2 subpages to the page Trash · restore: liveknowledge restore "Team handbook" p1',
    ]);
  });

  it('passes on the api refusing a title two pages share, and a locked page', async () => {
    for (const [error, status] of [
      ['ambiguous', 400],
      ['page_locked', 409],
    ] as const) {
      const api = fakeApi({
        [base]: { document: { id: DOC_A, name: 'Handbook' } },
        [`${base}/trash/Holidays`]: () => Response.json({ error, message: error }, { status }),
      });
      const ctx = contextOf(api, [], []) as unknown as VerbContext;
      await expect(run(trash, ctx, { doc: DOC_A, page: 'Holidays' })).rejects.toMatchObject({
        status,
      });
    }
  });

  it('says the Trash is empty', async () => {
    const { ctx } = setup({ [`${base}/trash`]: { pages: [] } });
    expect(trash.text!((await run(trash, ctx, { doc: DOC_A })) as never)).toEqual([
      'the page Trash is empty',
    ]);
  });
});

describe('restore', () => {
  it('reads a title against the Trash, then restores that page with its subpages', async () => {
    const { ctx, sent } = setup({
      [`${base}/trash`]: { pages: TRASHED },
      [`${base}/trash/aaaa0001/restore`]: { restored: ['aaaa0001', 'aaaa0002'], topLevel: false },
    });
    const out = await run(restore, ctx, { doc: DOC_A, page: 'old process' });
    expect(sent).toEqual([`GET ${base}/trash`, `POST ${base}/trash/aaaa0001/restore`]);
    expect(restore.text!(out)).toEqual(['+ "Old process" and 1 subpage restored where it stood']);
  });

  it('says a page came back at the top level when its parent is gone', async () => {
    const { ctx } = setup({
      [`${base}/trash`]: { pages: TRASHED },
      [`${base}/trash/aaaa0002/restore`]: { restored: ['aaaa0002'], topLevel: true },
    });
    const out = await run(restore, ctx, { doc: DOC_A, page: 'aaaa0002' });
    expect(restore.text!(out)).toEqual([
      '+ "Steps" restored at the top level: its old parent is gone',
    ]);
    expect(restore.quiet!(out)).toEqual(['aaaa0002']);
  });
});

describe('trashedPageNamed', () => {
  it('takes an id, an id prefix of four or more, or a title one page alone has', () => {
    expect(trashedPageNamed(TRASHED, 'bbbb0003', 'kb').id).toBe('bbbb0003');
    expect(trashedPageNamed(TRASHED, 'bbbb', 'kb').id).toBe('bbbb0003');
    expect(trashedPageNamed(TRASHED, 'STEPS', 'kb').id).toBe('aaaa0002');
    // Under four characters is never read as the start of an id.
    expect(() => trashedPageNamed(TRASHED, 'bbb', 'kb')).toThrow(VerbRefusal);
  });

  it('refuses a page not in the Trash, and a name two pages share, naming each', () => {
    expect(() => trashedPageNamed(TRASHED, 'Nope', 'Team handbook')).toThrow(
      expect.objectContaining({
        hint: 'list the page Trash with: liveknowledge trash "Team handbook"',
      }),
    );
    const twins = [...TRASHED, { ...TRASHED[1]!, id: 'cccc0004' }];
    try {
      trashedPageNamed(twins, 'Holidays', 'kb');
      expect.unreachable();
    } catch (err) {
      expect((err as VerbRefusal).code).toBe('ambiguous');
      expect((err as VerbRefusal).lines).toEqual(['bbbb0003  "Holidays"', 'cccc0004  "Holidays"']);
    }
    // An id start two trashed pages share is refused the same way.
    const prefixed = [...TRASHED, { ...TRASHED[1]!, id: 'bbbb0009', name: 'Other' }];
    expect(() => trashedPageNamed(prefixed, 'bbbb', 'kb')).toThrow(
      expect.objectContaining({ code: 'ambiguous' }),
    );
  });
});
