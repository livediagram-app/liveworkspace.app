// An item named by its address (liveworkspace/docs/specs/021-mcp/mcp.md "Items shared with the person"): the id it
// becomes, the share code every api call then carries, and what an address that opens nothing is told.
import { createAddressing } from '@liveworkspace/agent-verbs/addressing';
import { ApiError } from '@liveworkspace/api-client';
import { describe, expect, it, vi } from 'vitest';
import type { Env } from './env';
import { createItemLinks, DEAD_LINK_WORDS, isAddress } from './item-link';
import { createProductApi } from './product-api';
import { ToolInputError } from './tool-result';

const PRODUCT = {
  cli: 'liveplanner',
  noun: 'project',
  collection: 'projects',
  word: 'plan',
} as const;
const SITE = 'https://www.liveplanner.app';
const EXTRA = { authInfo: { token: 'lwt_bo' } };
const { parseFileUrl } = createAddressing({ product: PRODUCT, listAllFiles: async () => [] });
const { apiJson } = createProductApi({
  product: 'liveplanner',
  agentHeaders: { client: 'X-Liveplanner-Client', agent: 'X-Liveplanner-Agent' },
  errorTypeToken: (kind) => kind,
});

function setup(answer: (path: string) => Response) {
  const asked: { path: string; code: string | null }[] = [];
  const env = {
    API: {
      fetch: async (request: Request) => {
        const path = new URL(request.url).pathname;
        asked.push({ path, code: request.headers.get('X-Share-Code') });
        return answer(path);
      },
    },
  } as unknown as Env;
  const withItemLink = createItemLinks({
    product: PRODUCT,
    idKey: 'projectId',
    hostOf: () => SITE,
    parseUrl: parseFileUrl,
    apiJson,
  });
  // A tool that reads its plan, as every one does.
  const tool = vi.fn(async (input: unknown) => {
    const { projectId } = input as { projectId: string };
    await apiJson(env, 'lwt_bo', `/projects/${projectId}`);
    return projectId;
  });
  const run = (input: unknown) => withItemLink(env, [input, EXTRA], tool);
  return { asked, env, run, tool, withItemLink };
}
const opens = (path: string) =>
  path.startsWith('/api/share/')
    ? Response.json({ project: { id: 'p1', name: 'Budget' }, role: 'view', tabId: null })
    : Response.json({});

describe('createItemLinks', () => {
  it('opens a share link through the share door, and reads the item with its code', async () => {
    const { asked, run, tool } = setup(opens);
    expect(await run({ projectId: ` ${SITE}/project/shared?s=AB12 `, sheet: 'Budget' })).toBe('p1');
    expect(tool).toHaveBeenCalledWith({ projectId: 'p1', sheet: 'Budget' }, EXTRA);
    expect(asked).toEqual([
      { path: '/api/share/AB12', code: null },
      { path: '/api/projects/p1', code: 'AB12' },
    ]);
  });

  it('reads the id of an item its api answers bare', async () => {
    const { run } = setup((path) =>
      Response.json(path.startsWith('/api/share/') ? { id: 'p7', name: 'Ana', level: 'view' } : {}),
    );
    expect(await run({ projectId: `${SITE}/project/shared?s=AB12` })).toBe('p7');
  });

  it('keeps two calls at once to their own links', async () => {
    const { asked, run } = setup((path) =>
      path.startsWith('/api/share/')
        ? Response.json({ project: { id: `plan-${path.split('/').pop()}` } })
        : Response.json({}),
    );
    await Promise.all(
      ['A', 'B'].map((code) => run({ projectId: `${SITE}/project/shared?s=${code}` })),
    );
    expect(
      asked.filter((a) => a.code !== null).sort((a, b) => a.path.localeCompare(b.path)),
    ).toEqual([
      { path: '/api/projects/plan-A', code: 'A' },
      { path: '/api/projects/plan-B', code: 'B' },
    ]);
  });

  it('reads the id from the item’s own address, and leaves every other call as it came', async () => {
    const { asked, env, run, withItemLink } = setup(opens);
    expect(await run({ projectId: `${SITE}/project/p9?tab=x` })).toBe('p9');
    expect(await run({ projectId: 'p2' })).toBe('p2');
    expect(asked.map((a) => a.code)).toEqual([null, null]);
    // A tool with no input is handed `extra` alone.
    const bare = vi.fn(() => 'ok');
    expect(await withItemLink(env, [EXTRA], bare)).toBe('ok');
    expect(bare).toHaveBeenCalledWith(EXTRA);
  });

  it('refuses another site’s address, and a page that is no item, in words', async () => {
    const { asked, run, tool } = setup(opens);
    for (const projectId of [
      'https://example.com/project/shared?s=AB12',
      `${SITE}/explorer`,
      `${SITE}/project/shared`,
      'https://',
    ])
      await expect(run({ projectId })).rejects.toThrow(/isn’t the address of a plan here/);
    expect(asked).toEqual([]);
    expect(tool).not.toHaveBeenCalled();
  });

  it('says a dead link is dead, and lets the api’s other refusals through', async () => {
    const dead = setup(() => Response.json({ error: 'not_found' }, { status: 404 }));
    const link = { projectId: `${SITE}/project/shared?s=GONE` };
    await expect(dead.run(link)).rejects.toEqual(new ToolInputError(DEAD_LINK_WORDS));
    const locked = setup(() => Response.json({ error: 'password_required' }, { status: 401 }));
    await expect(locked.run(link)).rejects.toBeInstanceOf(ApiError);
    const odd = createItemLinks({
      product: PRODUCT,
      idKey: 'projectId',
      hostOf: () => SITE,
      parseUrl: () => {
        throw new TypeError('a bug');
      },
      apiJson,
    });
    await expect(odd(dead.env, [link, EXTRA], dead.tool as never)).rejects.toThrow('a bug');
  });
});

it('isAddress tells an address from an id', () => {
  expect([' HTTPS://x.y/z', 'http://localhost:3200/a'].every(isAddress)).toBe(true);
  expect(['plan:abc', 'abc', 3, undefined].some(isAddress)).toBe(false);
});
