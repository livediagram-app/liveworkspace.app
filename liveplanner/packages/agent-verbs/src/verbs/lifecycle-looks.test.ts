import { describe, expect, it } from 'vitest';
import { contextOf, DOC_A, fakeApi, library, tabsOfA } from '../testing/fake-api';
import { projectCreate, tabAdd } from './lifecycle';

// A new plan's or tab's look, several tabs at once and a Dashboard tab, as create_project and add_tab take them
// (docs/specs/015-api/cli.md "Commands").
function creating(files: Record<string, string>) {
  const bodies: unknown[] = [];
  const api = fakeApi({
    '/projects': async (r: Request) => {
      const body = (await r.json()) as { id: string; name: string; tabs: unknown[] };
      bodies.push(body);
      return Response.json({ project: { id: body.id, name: body.name, tabs: body.tabs } });
    },
  });
  const ctx = contextOf(api, [], [], { readInput: async (p) => files[p]! });
  return { ctx, bodies };
}

const refusalOf = (p: Promise<unknown>) => p.catch((e: unknown) => e);

describe('project create with several tabs and a look', () => {
  it('sends every tab, painted with the theme unless it names one, each in the finish', async () => {
    const { ctx, bodies } = creating({
      'tabs.json': JSON.stringify([
        { name: 'Board', template: 'kanban' },
        { elements: [], theme: 'ocean' },
        { name: 'Empty' },
      ]),
    });
    const out = await projectCreate.run!(
      ctx,
      projectCreate.input.parse({
        name: 'Launch',
        tabs: 'tabs.json',
        theme: 'forest',
        finish: 'sketch',
        markUsed: false,
      }),
    );
    expect(bodies[0]).toEqual({
      id: 'new-1',
      name: 'Launch',
      source: 'cli',
      markUsed: false,
      tabs: [
        { id: 'new-2', name: 'Board', template: 'kanban', theme: 'forest', finish: 'sketch' },
        { id: 'new-3', name: 'Tab 2', elements: [], theme: 'ocean', finish: 'sketch' },
        { id: 'new-4', name: 'Empty', elements: [], theme: 'forest', finish: 'sketch' },
      ],
    });
    expect(out.text).toContain('· 3 tabs ·');
  });

  it('paints one tab from a template', async () => {
    const { ctx, bodies } = creating({});
    await projectCreate.run!(ctx, { name: 'Retro', template: 'kanban', theme: 'forest' });
    expect(bodies[0]).toMatchObject({
      tabs: [{ name: 'Retro', template: 'kanban', theme: 'forest' }],
    });
  });

  it('refuses a theme no catalogue holds, both --tabs and a single tab, and a file that is no list of tabs', async () => {
    const { ctx } = creating({
      'bad.json': 'nope',
      'dash.json': '[{"name":"D","dashboard":{"tabs":"every"}}]',
      'both.json': '[{"name":"B","template":"kanban","elements":[{"id":"x"}]}]',
      'theme.json': '[{"name":"B","template":"kanban","theme":"nope"}]',
      'typo.json': '[{"name":"B","tempalte":"kanban"}]',
    });
    expect(await refusalOf(projectCreate.run!(ctx, { name: 'X', theme: 'nope' }))).toMatchObject({
      code: 'usage',
      message: expect.stringContaining('Unknown theme "nope"'),
    });
    expect(
      await refusalOf(projectCreate.run!(ctx, { name: 'X', tabs: 'bad.json', template: 'kanban' })),
    ).toMatchObject({ message: 'give --tabs, or --tab with -f or --template, not both' });
    for (const [file, words] of [
      ['bad.json', 'the --tabs file is not a list of tabs: '],
      ['dash.json', 'tab 1: a dashboard is added once the plan exists'],
      ['both.json', 'tab 1: give a template or elements'],
      ['theme.json', 'the --tabs file is not a list of tabs: 0.theme: '],
      ['typo.json', 'the --tabs file is not a list of tabs: tab 1: unknown key "tempalte"'],
    ] as const)
      expect(await refusalOf(projectCreate.run!(ctx, { name: 'X', tabs: file }))).toMatchObject({
        code: 'usage',
        message: expect.stringContaining(words),
      });
  });

  it('names where in the file a tab goes wrong', async () => {
    const { ctx } = creating({ 'x.json': '[{"name":3}]' });
    expect(await refusalOf(projectCreate.run!(ctx, { name: 'X', tabs: 'x.json' }))).toMatchObject({
      message: expect.stringContaining('0.name: '),
    });
  });
});

describe('tab add with a dashboard and a look', () => {
  function adding(files: Record<string, string>) {
    const bodies: unknown[] = [];
    const api = fakeApi({
      ...library,
      ...tabsOfA,
      [`/projects/${DOC_A}/tabs/tab-one-0000`]: { tab: { id: 'tab-one-0000', kind: 'board' } },
      [`/projects/${DOC_A}/tabs/new-1/changesets`]: async (r: Request) => {
        bodies.push(await r.json());
        return Response.json({
          dryRun: false,
          changeset: null,
          results: [],
          text: '',
          warnings: [],
        });
      },
    });
    return { ctx: contextOf(api, [], [], { readInput: async (p) => files[p]! }), bodies };
  }

  it('resolves the dashboard against the plan’s tabs, then sends it with the theme and finish', async () => {
    const { ctx, bodies } = adding({ 'd.json': '{"tabs":["Overview"],"metrics":["count"]}' });
    await tabAdd.run!(
      ctx,
      tabAdd.input.parse({
        project: 'Auth flow',
        name: 'Summary',
        dashboard: 'd.json',
        theme: 'forest',
        finish: 'marker',
      }),
    );
    expect(bodies[0]).toMatchObject({
      replace: {
        name: 'Summary',
        theme: 'forest',
        finish: 'marker',
        dashboard: { tabs: [{ tabId: 'tab-one-0000', of: 'board' }] },
      },
    });
  });

  it('refuses a dashboard with a template, one that is not a dashboard, and a tab it cannot show', async () => {
    const { ctx } = adding({ 'd.json': '{"tabs":["Details"]}', 'bad.json': '{"metrics":["x"]}' });
    const run = (more: Record<string, string>) =>
      refusalOf(tabAdd.run!(ctx, tabAdd.input.parse({ project: 'Auth flow', name: 'S', ...more })));
    expect(await run({ dashboard: 'd.json', template: 'kanban' })).toMatchObject({
      message: 'a dashboard is given alone, never with -f or --template',
    });
    expect(await run({ dashboard: 'bad.json' })).toMatchObject({
      code: 'usage',
      message: expect.stringContaining('the --dashboard file is not a dashboard: metrics.0'),
    });
    expect(await run({ dashboard: 'd.json' })).toMatchObject({
      code: 'dashboard_invalid',
      message: expect.stringContaining('No Board or Sheet tab "Details"'),
    });
    expect(await run({ theme: 'nope' })).toMatchObject({ code: 'usage' });
  });
});
