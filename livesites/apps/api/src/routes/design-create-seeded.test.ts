import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { getDesign, getTab } from '../db';
import { makeTestRouteContext } from './test-route-context';
import { handleDesigns } from './designs';
import { asUser } from './test-route-context';
import { compileSeededTabs } from './design-seed';
import type { Tab } from '@livesites/design';

// A create's seeded tabs given as a template (docs/specs/015-api/api.md): compiled by
// applyReplace before anything is written, the intent derived from the first, a refusal naming the tab.

let db: SqliteD1;

function create(tabs: unknown[], extra: Record<string, unknown> = {}) {
  return handleDesigns(
    makeTestRouteContext('POST', '/api/designs', {
      env: db.env,
      ...asUser('user_alice'),
      body: { id: 'd1', name: 'Shop', tabs, ...extra },
    }),
  );
}

beforeEach(() => {
  db = sqliteD1();
  vi.spyOn(console, 'info').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('seeded tabs compiled on create', () => {
  it('records the CLI as the source of a seeded create', async () => {
    const res = await create([{ id: 't1', name: 'Home', template: 'blank-wireframe-browser' }], {
      source: 'cli',
    });
    expect(res.status).toBe(201);
    expect((await getDesign(db.env, 'd1'))?.source).toBe('cli');
  });

  it('stores a graph or Mermaid tab as given, compiling nothing', async () => {
    // The graph and Mermaid builders went with the diagram kinds: such a tab is no seed source now.
    const tabs = [{ id: 'b', name: 'B', graph: { nodes: [] }, mermaid: 'graph TD' }];
    expect(compileSeededTabs(tabs, 'd1')).toEqual({ tabs, intent: null });
  });

  it('builds a template tab and derives the intent from it when none is given', async () => {
    expect(
      (await create([{ id: 't1', name: 'Home', template: 'blank-wireframe-browser' }])).status,
    ).toBe(201);
    // A template makes a site (docs/specs/030-site/section-library.md "The fork's template kinds").
    expect((await getTab(db.env, 'd1', 't1'))?.site?.pages).toHaveLength(1);
    expect(await getDesign(db.env, 'd1')).toMatchObject({ opensIn: 'pages' });
  });

  it('keeps an intent the create gives', async () => {
    await create([{ id: 't1', name: 'Home', template: 'blank-wireframe-browser' }], {
      intent: { mode: 'pages' },
    });
    const summary = await getDesign(db.env, 'd1');
    expect(summary).toMatchObject({ opensIn: 'pages' });
  });

  it('refuses the whole create by the tab the engine refused, writing nothing', async () => {
    const res = await create([
      { id: 't1', name: 'Ok', elements: [] },
      { id: 't2', name: 'Bad', template: 'no-such-template' },
    ]);
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ tabId: 't2', text: expect.any(String) });
    expect(await getDesign(db.env, 'd1')).toBeNull();
  });

  it('leaves an elements tab, and an unknown source, as they were', async () => {
    expect(
      (await create([{ id: 't1', name: 'Plain', elements: [] }], { source: 'web' })).status,
    ).toBe(201);
    expect((await getDesign(db.env, 'd1'))?.source).toBeNull();
  });
});

describe("a seeded tab marked compile (the CLI's)", () => {
  const el = {
    id: 'n1',
    type: 'shape',
    shape: 'square',
    x: 0,
    y: 0,
    width: 120,
    height: 60,
    label: 'A',
  };

  it('compiles its elements in its theme and finish, as a replace on a new tab does', async () => {
    const res = await create([
      { id: 't1', name: 'Flow', elements: [el], theme: 'ocean', finish: 'sketch', compile: true },
    ]);
    expect(res.status).toBe(201);
    const tab = await getTab(db.env, 'd1', 't1');
    expect(tab).toMatchObject({ theme: 'ocean', finish: 'sketch' });
    expect(tab?.elements.map((e) => e.id)).toEqual(['n1']);
    expect(tab).not.toHaveProperty('compile');
  });

  it('refuses elements beside a template, whose site takes none', () => {
    const out = compileSeededTabs(
      [
        {
          id: 't1',
          name: 'Logo',
          template: 'blank-wireframe-browser',
          elements: [el],
          layout: 'auto',
          compile: true,
        },
      ],
      'd1',
    );
    expect(out).toHaveProperty('refusal');
  });

  it('builds a template as its site, keeping the layout and the template off the stored tab', () => {
    const out = compileSeededTabs(
      [{ id: 't1', name: 'Blog', template: 'wireframe-blog', layout: 'auto', compile: true }],
      'd1',
    );
    const [tab] = (out as { tabs: Tab[] }).tabs;
    expect(tab!.site?.settings.template).toBe('journal');
    expect(tab).not.toHaveProperty('layout');
    expect(tab).not.toHaveProperty('template');
  });

  it('builds a template alone, an empty tab from nothing, and lays elements out when asked', () => {
    const out = compileSeededTabs(
      [
        {
          id: 't1',
          name: 'Home',
          template: 'blank-wireframe-browser',
          elements: [],
          compile: true,
        },
        { id: 't2', name: 'Empty', compile: true },
        { id: 't3', name: 'Laid', elements: [el], layout: 'preserve', compile: true },
        { id: 't4', name: 'Bare', template: 'blank-wireframe-browser', compile: true },
      ],
      'd1',
    ) as { tabs: Tab[] };
    expect(out.tabs[0]!.site?.pages).toHaveLength(1);
    expect(out.tabs[1]!.elements).toEqual([]);
    expect(out.tabs[2]!.elements[0]).toMatchObject({ id: 'n1', x: 0, y: 0 });
    expect(out.tabs[3]!.site?.pages).toHaveLength(1);
  });

  it('refuses the create when its elements are refused, or its template is unknown', async () => {
    expect(
      compileSeededTabs([{ id: 't1', elements: [{ id: 'x', type: 'nope' }], compile: true }], 'd1'),
    ).toMatchObject({ refusal: { body: { tabId: 't1' } } });
    expect(
      compileSeededTabs([{ id: 't1', template: 'no-such', elements: [el], compile: true }], 'd1'),
    ).toMatchObject({ refusal: { body: { tabId: 't1' } } });
  });
});

describe('compileSeededTabs', () => {
  it('passes through what is not a template seed: elements, a template beside elements, no id, not a tab', () => {
    const tabs = [
      { id: 'a', name: 'A', elements: [] },
      { id: 'b', name: 'B', elements: [], template: 'blank-wireframe-browser' },
      { name: 'C', template: 'blank-wireframe-browser' },
      'not a tab',
    ];
    expect(compileSeededTabs(tabs, 'd1')).toEqual({ tabs, intent: null });
  });

  it('names an unnamed compiled tab, keeps its other fields, and themes it', () => {
    const out = compileSeededTabs(
      [
        {
          id: 't1',
          template: 'blank-wireframe-browser',
          theme: 'ocean',
          background: 'dots',
        },
      ],
      'd1',
    );
    expect(out).toMatchObject({
      tabs: [{ id: 't1', name: 'Tab', background: 'dots' }],
      intent: { mode: 'pages' },
    });
  });
});
