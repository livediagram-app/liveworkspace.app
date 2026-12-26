// A send's new canvas made once an attempt (liveworkspace/docs/specs/004-index/send-to.md "Trying again"), through the
// app's own doors and a real document store: a repeat finds the canvas the first try made, as the person has it now.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IndexError, type PlanDiagramDraw } from '@liveworkspace/index-client';

type Row = { ownerId: string; app: string; trashedAt: number | null; archivedAt: number | null };
const { rows } = vi.hoisted(() => ({ rows: new Map<string, Row>() }));
vi.mock('../index-service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../index-service')>()),
  indexFor: (_env: unknown, caller: { personId: string }) => ({
    createItem: async ({ id, app }: { id: string; app: string }) => {
      if (rows.has(id)) throw new IndexError(409, 'item_exists');
      rows.set(id, { ownerId: caller.personId, app, trashedAt: null, archivedAt: null });
      return { item: { id }, grant: {} };
    },
    getItem: async (id: string) => ({ item: { id, ...rows.get(id)! } }),
    deleteItem: async (id: string) => void rows.delete(id),
  }),
}));

import { attemptFirstTabId } from '@liveworkspace/index-app';
import { documentRoom } from '../document-client';
import { writePlanTab } from '../document-room/plan-diagram-tab';
import { getTab, upsertTab } from '../db/tabs';
import { sqliteD1 } from '../test-sqlite-d1';
import { documentFromGraph } from './internal-graph';
import { documentFromPlan } from './internal-plan-diagram';

const ID = '0d5f1f0e-7c1b-8a55-9b1e-1a2b3c4d5e6f';
const TAB = attemptFirstTabId(ID);
const LINK = 'https://lp.test/project/P';

const plan = (label = 'Design'): PlanDiagramDraw => ({
  owner: 'user_ada',
  name: 'Launch diagram',
  graph: {
    title: 'Launch',
    lanes: [{ id: 'todo', label: 'To Do' }],
    nodes: [{ card: 'c0', label, lane: 'todo', done: false, critical: false, link: LINK }],
    edges: [],
    total: 1,
  },
  caption: 'Drawn from Launch plan',
  link: LINK,
  newId: ID,
});
const graph = {
  owner: 'user_ada',
  name: 'Map',
  caption: 'From Handbook',
  link: LINK,
  graph: { nodes: [{ id: 'a', label: 'Start' }], edges: [] },
};

beforeEach(() => {
  rows.clear();
  for (const level of ['info', 'debug', 'warn', 'error'] as const)
    vi.spyOn(console, level).mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const labels = async (env: ReturnType<typeof sqliteD1>['env'], tabId: string) =>
  JSON.stringify((await getTab(env, ID, tabId))?.elements ?? null);
// The local stand-in room has no redraw of its own.
const redrawing = (env: ReturnType<typeof sqliteD1>['env']) => (id: string) => ({
  outline: () => documentRoom(env, id).outline(),
  drawPlanTab: (write: Parameters<typeof writePlanTab>[2]) => writePlanTab(env, id, write),
});
const tabIds = async (env: ReturnType<typeof sqliteD1>['env']) =>
  (await documentRoom(env, ID).outline()).tabs.map((t) => t.id);

describe('a plan drawn again under its attempt', () => {
  it('answers the same canvas and tab, brought up to the board as it is now', async () => {
    const { env } = sqliteD1();
    const made = { status: 'ok', id: ID, tabId: TAB };
    expect(await documentFromPlan(env, plan(), redrawing(env))).toEqual(made);
    expect(await documentFromPlan(env, plan('Design it all'), redrawing(env))).toEqual(made);
    expect(await tabIds(env)).toEqual([TAB]);
    expect(await labels(env, TAB)).toContain('Design it all');
    expect(rows.size).toBe(1);
  });

  it('leaves one the person has changed since as they have it', async () => {
    const { env } = sqliteD1();
    await documentFromPlan(env, plan(), redrawing(env));
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 60_000 });
    await upsertTab(env, ID, { id: TAB, name: 'Mine', elements: [] }, 0);
    expect(await documentFromPlan(env, plan('Design it all'), redrawing(env))).toMatchObject({
      status: 'ok',
    });
    expect(await labels(env, TAB)).toBe('[]');
  });
});

describe('a graph sent again under its attempt', () => {
  it('names its own tab, not one the person put before it', async () => {
    const { env } = sqliteD1();
    await documentFromGraph(env, { ...graph, newId: ID });
    await upsertTab(env, ID, { id: 'mine', name: 'Mine', elements: [] }, 0);
    expect(await documentFromGraph(env, { ...graph, newId: ID })).toMatchObject({
      status: 'ok',
      id: ID,
      tabId: TAB,
    });
  });

  it('says a canvas the person began anew moved on, writing nothing', async () => {
    const { env } = sqliteD1();
    rows.set(ID, { ownerId: 'user_ada', app: 'livediagram', trashedAt: null, archivedAt: null });
    await documentRoom(env, ID).importFile({
      name: 'Mine',
      ownerId: 'user_ada',
      presentation: null,
      copy: {
        images: [],
        tabs: [
          {
            id: 'mine',
            name: 'Mine',
            orderIndex: 0,
            folder: null,
            data: '{"elements":[]}',
            elementCount: 0,
          },
        ],
      },
    } as never);
    expect(await documentFromGraph(env, { ...graph, newId: ID })).toEqual({ status: 'moved_on' });
    expect(await tabIds(env)).toEqual(['mine']);
  });

  it('draws a new tab in an existing canvas once', async () => {
    const drawGraphTab = vi.fn(async () => ({ status: 'ok' as const }));
    const hasTab = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true);
    const room = () => ({ drawGraphTab, hasTab, outline: vi.fn() });
    const ask = { ...graph, itemId: 'doc-9', newTabId: ID };
    const drawn = { status: 'ok', id: 'doc-9', tabId: ID };
    expect(await documentFromGraph({} as never, ask, room)).toEqual(drawn);
    expect(await documentFromGraph({} as never, ask, room)).toEqual(drawn);
    expect(drawGraphTab).toHaveBeenCalledOnce();
  });
});
