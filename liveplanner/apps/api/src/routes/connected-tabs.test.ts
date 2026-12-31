import { describeConnectedTabs } from '@liveworkspace/api-core/testing/connected-tabs-suite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type TabConnection } from '@liveworkspace/index-client';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { deleteTabRow } from '../db/tabs';
import type { PlanGrant as ItemGrant } from '../index-service';
import { makeTestRouteContext } from './test-route-context';
import { handleProjects } from './projects';
import {
  addConnectedPlanTab,
  connectedTabArrival,
  removeConnectedPlanTab,
} from '../plan-room/connected-tab';
import { exportPlanCopy, importPlanCopy } from '../plan-room/plan-content';
import { exportProjectFile, readProjectFile } from '../plan-room/project-file';
import { redactProjectForScope } from '../redact-project';
import { opForScope } from '../room-scope';
import { drainOutbox } from '../plan-room/plan-outbox';

// Connected tabs in a plan (liveworkspace/docs/specs/004-index/connected-tabs.md, blueprint "Each app"): the
// column, the editor's save that adds one and the index's confirm, the removal the index hears, the reverse write,
// scope redaction, copies, exports, the tab kinds' own writes, and who may do each (Editor, Participant, Viewer).

const told = { confirm: vi.fn(), remove: vi.fn() };
vi.mock('../index-service', async (original) => ({
  ...(await original<typeof import('../index-service')>()),
  indexAppClient: () => ({
    confirmConnection: async (...args: unknown[]) => void told.confirm(...args),
    removeConnection: async (...args: unknown[]) => void told.remove(...args),
  }),
}));

const OWNER = 'user_owner';
const CONNECTION: TabConnection = { id: 'cn_abcdefghijklmnop', app: 'livediagram', itemId: 'd1' };
const AGAIN: TabConnection = { id: 'cn_qrstuvwxyz012345', app: 'livedesign', itemId: 'g1' };

async function call(
  db: SqliteD1,
  method: string,
  path: string,
  opts: { body?: unknown; token?: boolean; grant?: ItemGrant; owner?: string } = {},
) {
  const waits: Promise<unknown>[] = [];
  const res = await handleProjects(
    makeTestRouteContext(method, path, {
      env: db.env,
      owner: opts.owner ?? OWNER,
      accountUserId: opts.token ? null : (opts.owner ?? OWNER),
      verifiedUserId: opts.owner ?? OWNER,
      body: opts.body,
      token: opts.token ? { id: 'tok_1' } : null,
      ...(opts.grant ? { grant: opts.grant } : {}),
      waitUntil: (p) => void waits.push(p),
    }),
  );
  await Promise.all(waits);
  return res;
}

async function plan(): Promise<SqliteD1> {
  const db = sqliteD1();
  const res = await call(db, 'POST', '/api/projects', {
    body: { id: 'D', name: 'Board', tabs: [{ id: 't1', name: 'Board', elements: [] }] },
  });
  expect(res.status).toBe(201);
  return db;
}

const column = (db: SqliteD1, tabId: string) =>
  db.sql.prepare('SELECT connection, data FROM tabs WHERE id = ?').get(tabId) as
    { connection: string | null; data: string } | undefined;

const addConnected = (db: SqliteD1, tabId = 't2', connection = CONNECTION, grant?: ItemGrant) =>
  call(db, 'PUT', `/api/projects/D/tabs/${tabId}`, {
    body: { id: tabId, name: 'Plan', elements: [], connection: { ...connection, code: 'secret' } },
    ...(grant ? { grant } : {}),
  });

beforeEach(() => {
  told.confirm.mockReset();
  told.remove.mockReset();
});
afterEach(() => vi.restoreAllMocks());

describeConnectedTabs({
  item: 'project',
  store: 'plan',
  sqliteD1,
  deleteTabRow,
  makeTestRouteContext,
  handleItems: handleProjects,
  addConnectedItemTab: addConnectedPlanTab,
  connectedTabArrival,
  removeConnectedItemTab: removeConnectedPlanTab,
  exportItemCopy: exportPlanCopy,
  importItemCopy: importPlanCopy,
  exportItemFile: exportProjectFile,
  readItemFile: readProjectFile,
  redactItemForScope: redactProjectForScope,
  opForScope,
  drainOutbox,
  told,
  outlineNamesFiles: true,
  savers: ['edit'],
});

describe('tab kinds', () => {
  it('never connects a Board, Sheet, Dashboard or Form tab', async () => {
    const db = await plan();
    for (const [index, kind] of (['board', 'sheet', 'dashboard', 'form'] as const).entries()) {
      const tabId = `k${index}`;
      const res = await call(db, 'PUT', `/api/projects/D/tabs/${tabId}`, {
        body: { id: tabId, name: 'Plan', kind, elements: [], connection: CONNECTION },
      });
      expect(res.status).toBe(200);
      expect((await res.json<{ tab: { connection?: unknown } }>()).tab.connection).toBeUndefined();
      expect(column(db, tabId)!.connection).toBeNull();
    }
    expect(told.confirm).not.toHaveBeenCalled();
  });

  it('lets no token write one or write over one: not a whole-tab save, nor a form write', async () => {
    const db = await plan();
    await addConnected(db);
    const put = await call(db, 'PUT', '/api/projects/D/tabs/t2', {
      token: true,
      body: { id: 't2', name: 'Plan', elements: [], connection: AGAIN },
    });
    expect(put.status).toBe(405);
    const form = await call(db, 'POST', '/api/projects/D/tabs/t2/form', {
      token: true,
      body: {
        form: { v: 1, heading: 'Bugs', sections: [{ id: 's', title: 'Bugs', questions: [] }] },
        connection: AGAIN,
      },
    });
    // A connected tab is no Form tab, so a form write never lands on it.
    expect(form.status).toBe(400);
    expect((await form.json<{ error: string }>()).error).toBe('not_a_form_tab');
    const row = column(db, 't2')!;
    expect(JSON.parse(row.connection!)).toEqual(CONNECTION);
    expect(row.data).not.toContain('connection');
    expect(told.confirm).toHaveBeenCalledTimes(1);
  });
});

describe('copies and exports', () => {
  it('carry exactly { id, app, itemId }', async () => {
    const db = await plan();
    await addConnected(db);
    const copy = (await exportPlanCopy(db.env, 'D', null, null))!;
    const copied = copy.tabs.find((t) => t.name === 'Plan')!;
    expect(copied.connection).toEqual(CONNECTION);
    expect(copied.data).not.toContain('connection');
    expect(copy.tabs.find((t) => t.name === 'Board')!.connection).toBeNull();
    await importPlanCopy(db.env, 'C', copy);
    expect(JSON.parse(column(db, copied.id)!.connection!)).toEqual(CONNECTION);
  });
});
