// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WorkbenchProjectSessionResponse } from '@liveplanner/api-schema';
import {
  confinementRefusal,
  setWorkbenchConfinement,
  workbenchAllows,
} from '@/lib/api/workbench-confinement';
import { createWorkbenchPort } from '@/lib/workbench/workbench-port';
import { workspacePlaces } from '@/lib/workbench/workspace-place';
import { runWorkbenchHandshake } from './useWorkbenchHandshake';
import { useWorkbenchRenewal } from './useWorkbenchRenewal';
import { explorerPlaceFields, useWorkspacePlaceMessages } from './useWorkspacePlaceMessages';
import { isInboxCardPage, takeTicketFromAddress } from './workbench-fragment';

// What this editor binds of the shared workbench page (packages/workbench `lib/embed`, `hooks/embed`, where its rules
// are tested): the liveplanner messages, the project scope, and this api's session calls and allow-list.

const ORIGIN = 'https://127.0.0.1:5175';
const TICKET = `Ab3_-xYz0123456789abcd.${'0f'.repeat(32)}`;
const SESSION: WorkbenchProjectSessionResponse = {
  session: `lvw_${'a'.repeat(43)}.${'0f'.repeat(32)}`,
  scope: 'project',
  projectId: 'doc-1',
  folderId: null,
  tabId: null,
  origin: ORIGIN,
  role: 'edit',
  expiresAt: Date.now() + 60_000,
  person: { id: 'user_1', name: 'Webber', color: '#0ea5e9' },
};
const RENEWED = { ...SESSION, session: `lvw_${'b'.repeat(43)}.${'0f'.repeat(32)}` };
const CONFINED = { scope: 'project' as const, projectId: 'doc-1', ownerId: 'user_1' };

function fakeWindow() {
  const listeners = new Set<(event: MessageEvent) => void>();
  const parent = { postMessage: vi.fn() };
  const win = {
    location: { hash: `#ticket=${TICKET}`, pathname: '/embed/workbench', search: '?d=doc-1' },
    history: { replaceState: vi.fn() },
    parent,
    addEventListener: (_: string, l: (event: MessageEvent) => void) => listeners.add(l),
    removeEventListener: (_: string, l: (event: MessageEvent) => void) => listeners.delete(l),
  } as unknown as Window;
  const deliver = (data: unknown) =>
    listeners.forEach((l) =>
      l({ data, origin: ORIGIN, source: parent } as unknown as MessageEvent),
    );
  return { win, parent, deliver };
}

let sent: { method: string; path: string }[];
let session: WorkbenchProjectSessionResponse;

beforeEach(() => {
  sent = [];
  session = SESSION;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      sent.push({ method, path: new URL(url, 'https://x.test').pathname });
      return method === 'POST'
        ? new Response(JSON.stringify(session), { status: 201 })
        : new Response(null, { status: 204 });
    }),
  );
});

afterEach(() => {
  setWorkbenchConfinement(null);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the workbench page, bound', () => {
  it('redeems a project ticket, binds on the ack, and renews with this app’s messages', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const { win, parent, deliver } = fakeWindow();
    const dispatch = vi.fn();

    const running = runWorkbenchHandshake(win, dispatch);
    await vi.waitFor(() => expect(parent.postMessage).toHaveBeenCalled());
    deliver({ type: 'liveplanner:hello-ack', v: 1, name: 'Acme Editor' });
    const port = await running;

    expect(dispatch).toHaveBeenCalledWith({
      type: 'read',
      ticket: TICKET,
      scope: 'project',
      projectId: 'doc-1',
    });
    expect(dispatch).toHaveBeenLastCalledWith({ type: 'acked', name: 'Acme Editor' });
    expect(parent.postMessage).toHaveBeenCalledWith({ type: 'liveplanner:hello', v: 1 }, ORIGIN);
    expect(sent[0]).toMatchObject({ method: 'POST' });
    expect(sent[0]!.path).toMatch(/\/workbench\/sessions$/);

    session = RENEWED;
    renderHook(() =>
      useWorkbenchRenewal({
        phase: { phase: 'mounted', session: SESSION, name: 'Acme Editor' },
        port,
        dispatch,
      }),
    );
    await vi.waitFor(() =>
      expect(parent.postMessage).toHaveBeenCalledWith({ type: 'liveplanner:renew', v: 1 }, ORIGIN),
    );
    await act(async () => deliver({ type: 'liveplanner:ticket', v: 1, ticket: TICKET }));
    await vi.waitFor(() =>
      expect(dispatch).toHaveBeenLastCalledWith({ type: 'renewed', session: RENEWED }),
    );
    expect(sent.at(-1)).toMatchObject({ method: 'DELETE' });
    expect(sent.at(-1)!.path).toMatch(/\/workbench\/sessions\/current$/);
  });

  it('refuses what this api’s allow-list refuses the session', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    setWorkbenchConfinement(CONFINED);
    const init = { headers: { Authorization: `Bearer ${SESSION.session}` } };
    expect(confinementRefusal('/api/projects/doc-1', init)).toBeNull();
    expect(confinementRefusal('/api/projects/doc-2', init)).not.toBeNull();
    expect(confinementRefusal('/api/projects', init)?.route).toBe('Get.Projects');
    expect(warn).toHaveBeenCalledWith('[workbench] request-confined', {
      method: 'GET',
      route: 'Get.Projects',
    });
  });

  it('tells the workbench an Explorer view’s place, which names no project or tab', () => {
    const port = { origin: ORIGIN, send: vi.fn(), subscribe: vi.fn(), close: vi.fn() };
    const { result } = renderHook(() => useWorkspacePlaceMessages(port));
    const fields = explorerPlaceFields({
      view: 'folder',
      folderId: 'f1',
      folderName: 'Minigames',
      projectCount: 1,
      role: 'edit',
    });
    expect(fields).toMatchObject({
      projectId: null,
      projectName: null,
      tabId: null,
      tabName: null,
    });
    result.current(fields);
    expect(port.send).toHaveBeenCalledExactlyOnceWith({
      type: 'liveplanner:place',
      v: 1,
      ...fields,
    });
  });

  it('places a project at its own page, in the frame and out of it', () => {
    const at = { kind: 'project', projectId: 'doc-1', tabId: null, shareCode: 'CODE2345' } as const;
    expect(workspacePlaces.workspaceFramePath(at)).toBe(
      '/embed/workbench/project/doc-1?s=CODE2345',
    );
    expect(workspacePlaces.appHrefOfPlace(at)).toBe('/project/doc-1?s=CODE2345');
  });

  it('reads the Inbox’s card page as the project scope, its card left in the address, and knows it by its path', () => {
    const at = { hash: `#ticket=${TICKET}`, pathname: '/embed/card', search: '?d=doc-1&card=c9' };
    const history = { replaceState: vi.fn() };
    expect(takeTicketFromAddress(at, history)).toEqual({
      ticket: TICKET,
      scope: 'project',
      projectId: 'doc-1',
    });
    expect(history.replaceState).toHaveBeenCalledWith(null, '', '/embed/card?d=doc-1&card=c9');
    expect(['/embed/card', '/embed/card/'].map(isInboxCardPage)).toEqual([true, true]);
    expect(['/embed/workbench', '/embed/card/other'].map(isInboxCardPage)).toEqual([false, false]);
  });

  it('keeps the Inbox’s focus for a card view that listens later', () => {
    const { win, deliver } = fakeWindow();
    const port = createWorkbenchPort(ORIGIN, win);
    const focus = {
      type: 'liveplanner:inbox-focus',
      v: 1,
      cardId: 'c1',
      focus: { kind: 'thread', threadId: 'th-1' },
    };
    deliver(focus);
    const heard = vi.fn();
    port.subscribe(heard);
    expect(heard).toHaveBeenCalledExactlyOnceWith(focus);
  });

  it('answers the plan session’s allow-list quietly: no assistants, no threads', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    setWorkbenchConfinement(CONFINED);
    expect(workbenchAllows('/api/projects/doc-1/items')).toBe(true);
    expect(workbenchAllows('/api/projects/doc-1/items/assistants')).toBe(false);
    expect(workbenchAllows('/api/projects/doc-1/threads?tabId=t1')).toBe(false);
    expect(warn).not.toHaveBeenCalled();
  });
});
