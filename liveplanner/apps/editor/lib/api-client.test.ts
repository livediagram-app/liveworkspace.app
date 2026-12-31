// @vitest-environment jsdom
import { describeApiClient } from '@liveworkspace/editor-suites/api-client-suite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as client from './api-client';
import { apiHeaders } from './api/core';
import { GUEST_TOKEN_STORAGE_KEY } from './guest-token-key';

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/api-client-suite'));
vi.mock('./api/plan-grants', async () => (await suite()).grantsMock('plan'));
vi.mock('@liveworkspace/workbench/lib/index-client', async () => (await suite()).indexClientMock());

describeApiClient({
  noun: 'project',
  app: 'liveplanner',
  client: {
    ...client,
    apiHeaders,
    apiCreateItem: client.apiCreateProject,
    apiLoadItem: client.apiLoadProject,
    apiSaveItemMeta: client.apiSaveProjectMeta,
  },
  GUEST_TOKEN_STORAGE_KEY,
  opensLinkBy: 'grant',
  intent: {
    sent: { mode: 'plan', tabKind: 'board', templateFamily: 'kanban' },
    words: 'plan:board:kanban',
  },
  metaAction: 'save project meta',
  keepsDeck: false,
  squaresTables: true,
});

describe('apiCreateProject: what a plan is made with', () => {
  afterEach(() => vi.unstubAllGlobals());

  // docs/specs/026-plan/item-types.md "The type catalogue": a copy's catalogue, or a Plan template's brought
  // types, ride the create; the built-ins (none given) send nothing.
  it('sends the type catalogue when one is given', async () => {
    const fetchSpy = vi.fn().mockImplementation(
      async () =>
        new Response(JSON.stringify({ project: { id: 'd1' } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    );
    vi.stubGlobal('fetch', fetchSpy);
    const itemTypes = { version: 1, types: [] };
    await client.apiCreateProject('owner', { id: 'd1', name: 'N', tabs: [], itemTypes });
    await client.apiCreateProject('owner', { id: 'd2', name: 'N', tabs: [], itemTypes: null });
    const bodies = fetchSpy.mock.calls.map(
      ([, init]) => JSON.parse((init as RequestInit).body as string) as Record<string, unknown>,
    );
    expect(bodies[0]!.itemTypes).toEqual(itemTypes);
    expect(bodies[1]).not.toHaveProperty('itemTypes');
  });

  // docs/specs/029-sheets/sheet-store.md "Offline projects", "Copies": a sync, a duplicate and a Drive import all
  // hand over the project's sheets. The field was typed but never sent, so a synced project with a Sheet came up
  // short and kept its local copy, and a copy landed without its sheets.
  it('sends the sheet store when one is given', async () => {
    const fetchSpy = vi.fn().mockImplementation(
      async () =>
        new Response(JSON.stringify({ project: { id: 'd1' } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    );
    vi.stubGlobal('fetch', fetchSpy);
    const sheets = [{ id: 's1', tabId: 't1', title: 'Responses', cells: [] }];
    await client.apiCreateProject('owner', { id: 'd1', name: 'N', tabs: [], sheets });
    await client.apiCreateProject('owner', { id: 'd2', name: 'N', tabs: [], sheets: [] });
    const bodies = fetchSpy.mock.calls.map(
      ([, init]) => JSON.parse((init as RequestInit).body as string) as Record<string, unknown>,
    );
    expect(bodies[0]!.sheets).toEqual(sheets);
    expect(bodies[1]).not.toHaveProperty('sheets');
  });
});
