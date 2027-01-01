import { describe, expect, it, vi } from 'vitest';
import type { ItemRouteContext } from './access';
import { createTabRename } from './tab-name';

// Who may name a tab, and what each refusal answers. Each product's tab-name tests run its binding on real SQLite.

function setup(
  over: {
    owner?: string | Response;
    item?: null;
    write?: boolean;
    scope?: string;
    grant?: null;
    rev?: number | null;
  } = {},
) {
  const renameTab = vi.fn(async () => (over.rev === undefined ? 5 : over.rev));
  const relayRename = vi.fn(async () => undefined);
  const handle = createTabRename<ItemRouteContext<object>>({
    logId: 'itemId',
    json: (body, init) => Response.json(body, init),
    notFound: () => new Response('not found', { status: 404 }),
    requireOwner: () => over.owner ?? 'user_ana',
    missingItem: async () => new Response('missing', { status: 404 }),
    grantOn: () =>
      over.grant === null
        ? null
        : { role: 'edit', tabScope: over.scope ?? null, shareCode: null, community: false },
    gateWrite: async () => over.write ?? true,
    deniedWrite: (_ctx, _id, tabId) => new Response(`denied ${tabId}`, { status: 403 }),
    structureRefusal: (_id, tabId) => new Response(`structure ${tabId}`, { status: 403 }),
    getItem: async () =>
      over.item === null
        ? null
        : { ownerId: 'user_ana', teamId: null, tabs: [{ id: 't1', name: 'One' }] },
    renameTab,
    relayRename,
  });
  const rename = (body: string, tabId = 't1') =>
    handle(
      {
        request: new Request('https://api.test/', { method: 'PUT', body }),
        env: {},
      } as unknown as ItemRouteContext<object>,
      'i1',
      tabId,
    );
  return { rename, renameTab, relayRename };
}

const answer = async (res: Response) => [res.status, await res.text()];

describe('a tab rename', () => {
  it('stores the name, tells the room and answers the tab', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const { rename, relayRename } = setup({ grant: null });
    const res = await rename('{"name":"Two"}');
    expect(await res.json()).toEqual({ tab: { id: 't1', name: 'Two' } });
    expect(relayRename).toHaveBeenCalledWith({}, 'i1', 't1', 'Two');
    expect(info).toHaveBeenCalledWith('[changeset] tab-renamed', {
      itemId: 'i1',
      tabId: 't1',
      rev: 5,
    });
    info.mockRestore();
  });

  it('is refused to who may not write, and to a link confined to this very tab', async () => {
    const nobody = new Response(null, { status: 400 });
    expect(await setup({ owner: nobody }).rename('{"name":"Two"}')).toBe(nobody);
    const cases = [
      [{ item: null }, [404, 'missing']],
      [{ write: false }, [403, 'denied t1']],
      [{ scope: 't1' }, [403, 'structure t1']],
    ] as const;
    for (const [over, refusal] of cases) {
      const { rename, renameTab } = setup(over);
      expect(await answer(await rename('{"name":"Two"}'))).toEqual(refusal);
      expect(renameTab).not.toHaveBeenCalled();
    }
  });

  it('answers a tab that is not there, or went meanwhile, and a name that is not one', async () => {
    expect((await setup().rename('{"name":"Two"}', 't9')).status).toBe(404);
    const gone = setup({ rev: null });
    expect((await gone.rename('{"name":"Two"}')).status).toBe(404);
    expect(gone.relayRename).not.toHaveBeenCalled();
    for (const body of ['{', '{}', '{"name":4}', '{"name":"  "}', 'null']) {
      expect((await setup().rename(body)).status).toBe(400);
    }
  });
});
