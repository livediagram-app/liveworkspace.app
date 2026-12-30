import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { getSite, getTab } from '../db';
import { makeTestRouteContext } from './test-route-context';
import { handleSites } from './sites';
import { asUser } from './test-route-context';
import { seededTabsOf } from './site-seed';
import { NO_ELEMENTS_CREATE_WORDS } from '@livesites/api-schema';
import type { Tab } from '@livesites/design';

// A create's seeded tabs given as a template (docs/specs/015-api/api.md): made
// before anything is written, the intent derived from the first, a refusal naming the tab.

let db: SqliteD1;

function create(tabs: unknown[], extra: Record<string, unknown> = {}) {
  return handleSites(
    makeTestRouteContext('POST', '/api/sites', {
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

describe('seeded tabs made on create', () => {
  it('records the CLI as the source of a seeded create', async () => {
    const res = await create([{ id: 't1', name: 'Home', template: 'blank-wireframe-browser' }], {
      source: 'cli',
    });
    expect(res.status).toBe(201);
    expect((await getSite(db.env, 'd1'))?.source).toBe('cli');
  });

  it('builds a template tab and derives the intent from it when none is given', async () => {
    expect(
      (await create([{ id: 't1', name: 'Home', template: 'blank-wireframe-browser' }])).status,
    ).toBe(201);
    // A template makes a site (docs/specs/030-site/section-library.md "The fork's template kinds").
    expect((await getTab(db.env, 'd1', 't1'))?.site?.pages).toHaveLength(1);
    expect(await getSite(db.env, 'd1')).toMatchObject({ opensIn: 'pages' });
  });

  it('keeps an intent the create gives', async () => {
    await create([{ id: 't1', name: 'Home', template: 'blank-wireframe-browser' }], {
      intent: { mode: 'pages' },
    });
    const summary = await getSite(db.env, 'd1');
    expect(summary).toMatchObject({ opensIn: 'pages' });
  });

  it('refuses the whole create by the tab whose template is unknown, writing nothing', async () => {
    const res = await create([
      { id: 't1', name: 'Ok', elements: [] },
      { id: 't2', name: 'Bad', template: 'no-such-template' },
    ]);
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      error: 'template_unknown',
      message: expect.stringContaining('no-such-template'),
      tabId: 't2',
    });
    expect(await getSite(db.env, 'd1')).toBeNull();
  });

  it('leaves an elements tab, and an unknown source, as they were', async () => {
    expect(
      (await create([{ id: 't1', name: 'Plain', elements: [] }], { source: 'web' })).status,
    ).toBe(201);
    expect((await getSite(db.env, 'd1'))?.source).toBeNull();
  });
});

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

describe("an agent's seeded tab", () => {
  const byToken = (tabs: unknown[]) =>
    handleSites(
      makeTestRouteContext('POST', '/api/sites', {
        env: db.env,
        ...asUser('user_alice'),
        body: { id: 'd1', name: 'Shop', tabs },
        token: { id: 'tok_1' },
      }),
    );

  it('refuses elements by its id in words that point to change_site, writing nothing', async () => {
    const res = await byToken([{ id: 't1', name: 'Flow', elements: [el] }]);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      error: 'elements_retired',
      message: NO_ELEMENTS_CREATE_WORDS,
      tabId: 't1',
    });
    expect(await getSite(db.env, 'd1')).toBeNull();
  });

  it('refuses them beside a template, for a tab a CLI marked compile, and whatever is not a list', () => {
    const refused = { refusal: { status: 400, body: { error: 'elements_retired', tabId: 't1' } } };
    const template = 'blank-wireframe-browser';
    expect(
      seededTabsOf([{ id: 't1', template, elements: [el], compile: true }], 'd1', false),
    ).toMatchObject(refused);
    expect(seededTabsOf([{ id: 't1', elements: [el] }], 'd1', true)).toMatchObject(refused);
    expect(seededTabsOf([{ id: 't1', elements: 'set a' }], 'd1', true)).toMatchObject(refused);
  });

  it('stores a tab already made (its site, no elements) as given', async () => {
    const made = (
      seededTabsOf([{ id: 't1', name: 'Shop', template: 'saas' }], 'd1', true) as { tabs: Tab[] }
    ).tabs;
    expect(seededTabsOf(made, 'd1', true)).toEqual({ tabs: made, intent: null });
    expect((await byToken(made)).status).toBe(201);
    expect((await getTab(db.env, 'd1', 't1'))?.site).toBeDefined();
  });

  it('makes a blank tab from nothing, in its theme and finish', () => {
    const out = seededTabsOf(
      [
        { id: 't1', name: 'Empty', theme: 'ocean', finish: 'sketch' },
        { id: 't2', elements: [], layout: 'auto', compile: true },
      ],
      'd1',
      true,
    ) as { tabs: Tab[] };
    expect(out.tabs[0]).toMatchObject({ elements: [], theme: 'ocean', finish: 'sketch' });
    expect(out.tabs[1]).toMatchObject({ id: 't2', name: 'Tab', elements: [] });
    for (const field of ['layout', 'compile', 'site'])
      expect(out.tabs[1]).not.toHaveProperty(field);
  });
});

describe('seededTabsOf', () => {
  it("passes through an editor's tabs, every element kept, and what is not a tab to make", () => {
    const tabs = [
      { id: 'a', name: 'A', elements: [el] },
      { id: 'b', name: 'B', elements: [el], template: 'blank-wireframe-browser' },
      { id: 'c', name: 'C' },
      { name: 'D', template: 'blank-wireframe-browser' },
      'not a tab',
    ];
    expect(seededTabsOf(tabs, 'd1', false)).toEqual({ tabs, intent: null });
  });

  it("makes a template its site, one of the fork's kinds the site it maps to", () => {
    const out = seededTabsOf(
      [{ id: 't1', name: 'Blog', template: 'wireframe-blog', elements: [], compile: true }],
      'd1',
      false,
    ) as { tabs: Tab[] };
    expect(out.tabs[0]!.site?.settings.template).toBe('journal');
    expect(out.tabs[0]).not.toHaveProperty('template');
  });

  it('names an unnamed tab it makes, keeps its other fields, and themes it', () => {
    const out = seededTabsOf(
      [{ id: 't1', template: 'blank-wireframe-browser', theme: 'ocean', background: 'dots' }],
      'd1',
      false,
    );
    expect(out).toMatchObject({
      tabs: [{ id: 't1', name: 'Tab', theme: 'ocean', background: 'dots' }],
      intent: { mode: 'pages' },
    });
  });
});
