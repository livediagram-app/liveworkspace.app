import { describe, expect, it } from 'vitest';
import { contextOf, DOC_A, fakeApi, library } from '../testing/fake-api';
import { styleLineFor, styleOf } from '../tab-style';
import { tabStyle } from './tab-style';

// `tab style` (docs/specs/024-agents/agent-changesets.md "Style"): as the MCP's style_project, one style changeset a
// tab.
const TABS = {
  [`/projects/${DOC_A}`]: {
    project: {
      id: DOC_A,
      name: 'Auth flow',
      tabs: [
        { id: 'tab-two-0000', name: 'Details', orderIndex: 1 },
        { id: 'tab-one-0000', name: 'Overview', orderIndex: 0 },
        { id: 'tab-out-0000', name: 'Hidden', orderIndex: 2, outOfScope: true },
        { id: 'tab-con-0000', name: 'Roadmap', orderIndex: 3, connection: { id: 'c1' } },
      ],
    },
  },
};

function styling(answer: (tabId: string) => Response) {
  const seen: { path: string; body: unknown; client: string | null }[] = [];
  const route = (tabId: string) => async (r: Request) => {
    seen.push({
      path: new URL(r.url).pathname,
      body: await r.json(),
      client: r.headers.get('x-liveplanner-client'),
    });
    return answer(tabId);
  };
  const api = fakeApi({
    ...library,
    ...TABS,
    [`/projects/${DOC_A}/tabs/tab-one-0000/changesets`]: route('tab-one-0000'),
    [`/projects/${DOC_A}/tabs/tab-two-0000/changesets`]: route('tab-two-0000'),
  });
  const ctx = contextOf(api);
  return { ctx, seen };
}

const written = (rev: number) =>
  Response.json({
    dryRun: false,
    changeset: { id: 'cs', rev },
    results: [],
    text: '',
    warnings: [],
  });

describe('tab style', () => {
  it('says a plan with no tab it can reach has none, never an empty answer', async () => {
    const tabs = TABS[`/projects/${DOC_A}`]!.project.tabs.filter((t) => t.orderIndex > 1);
    const project = { ...TABS[`/projects/${DOC_A}`]!.project, tabs };
    const ctx = contextOf(fakeApi({ ...library, [`/projects/${DOC_A}`]: { project } }));
    await expect(tabStyle.run!(ctx, { project: 'Auth flow', theme: 'forest' })).rejects.toThrow(
      'This plan has no tab you can reach.',
    );
  });

  it('restyles every tab the caller reaches, in order, one changeset each', async () => {
    const { ctx, seen } = styling((tabId) =>
      tabId === 'tab-one-0000'
        ? written(4)
        : Response.json({ dryRun: false, changeset: null, results: [], text: '', warnings: [] }),
    );
    const out = await tabStyle.run!(ctx, {
      project: 'Auth flow',
      theme: 'forest',
      finish: 'sketch',
    });
    expect(seen.map((s) => s.body)).toEqual([
      { style: { theme: 'forest', finish: 'sketch' } },
      { style: { theme: 'forest', finish: 'sketch' } },
    ]);
    expect(tabStyle.text!(out)).toEqual([
      'Restyled tab "Overview": theme forest, finish sketch.',
      'Tab "Details" already had that style.',
    ]);
    expect(tabStyle.quiet!(out)).toEqual(['tab-one-0000', 'tab-two-0000']);
    expect(out.tabs[0]).toEqual({ tabId: 'tab-one-0000', name: 'Overview', rev: 4 });
  });

  it('restyles one tab by name', async () => {
    const { ctx, seen } = styling(() => written(2));
    await tabStyle.run!(ctx, { project: 'Auth flow', tab: 'Details', font: 'caveat' });
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({ body: { style: { font: 'caveat' } }, client: 'cli' });
  });

  it('refuses nothing to change and an unknown theme or font, before any request', async () => {
    const { ctx, seen } = styling(() => written(2));
    const refusal = (input: Record<string, string>) =>
      tabStyle.run!(ctx, { project: 'Auth flow', ...input }).catch((e: unknown) => e);
    expect(await refusal({})).toMatchObject({
      code: 'usage',
      message: 'give --theme, --finish or --font',
    });
    expect(await refusal({ theme: 'nope' })).toMatchObject({
      message: expect.stringContaining('Unknown theme "nope". Themes: '),
    });
    expect(await refusal({ font: 'comic' })).toMatchObject({
      message: expect.stringContaining('Unknown font "comic". Fonts: '),
    });
    expect(seen).toEqual([]);
  });

  it('says which tabs were restyled before a refusal stops the run', async () => {
    const { ctx } = styling((tabId) =>
      tabId === 'tab-one-0000'
        ? written(3)
        : Response.json({ error: 'forbidden' }, { status: 403 }),
    );
    await expect(
      tabStyle.run!(ctx, { project: 'Auth flow', theme: 'forest' }),
    ).rejects.toMatchObject({
      status: 403,
    });
    expect(ctx.notices).toEqual(['Restyled tab "Overview": theme forest.']);
  });
});

describe('the style asked for', () => {
  it('keeps only the parts given, and says what a tab became', () => {
    expect(styleOf({ finish: 'marker' })).toEqual({ finish: 'marker' });
    expect(styleLineFor('Board', { font: 'caveat' }, true)).toBe(
      'Restyled tab "Board": font caveat.',
    );
  });
});
