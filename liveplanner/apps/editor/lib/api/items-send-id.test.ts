import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ItemWrite } from '@liveplanner/items';
import { sentJson } from '@liveworkspace/vitest-config/sent-request';
import { writeItem } from './items';

// docs/specs/015-api/api.md "Storage": a write carries the name it was first sent with, so the api takes it once.
const scope = { ownerId: 'owner-me', projectId: 'doc-cloud', shareCode: null, tabId: null };
const by = { id: 'p-me', name: 'Me', color: '#2563eb' };
const sendId = 'send-0001';

afterEach(() => vi.unstubAllGlobals());

function stub(answer: () => Response) {
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => answer());
  vi.stubGlobal('fetch', fetch);
  return fetch;
}
const set = { title: 'x' };

describe('a named write', () => {
  it.each<[string, ItemWrite]>([
    ['field change', { kind: 'patch', id: 'i1', patch: { set } }],
    ['move', { kind: 'move', id: 'i1', move: { after: null } } as ItemWrite],
    ['time entry', { kind: 'time', id: 'i1', field: 'f-time', op: { op: 'stop' } } as ItemWrite],
  ])('of one card, a %s, sends it in the body', async (_kind, write) => {
    const fetch = stub(() => Response.json({ item: { id: 'i1', rev: 2 }, rev: 2 }));
    await writeItem(scope, write, by, { sendId });
    expect(sentJson(fetch.mock.calls[0]![1])).toMatchObject({ sendId });
  });

  it('of many cards sends it on each, a change that has its own keeping it', async () => {
    const fetch = stub(() => Response.json({ items: [], rev: 2 }));
    const patches = [
      { id: 'i1', patch: { set } },
      { id: 'i2', patch: { set }, sendId: 'send-0002' },
    ];
    await writeItem(scope, { kind: 'patches', patches }, by, { sendId });
    expect(sentJson(fetch.mock.calls[0]![1])).toMatchObject({
      items: [
        { id: 'i1', sendId },
        { id: 'i2', sendId: 'send-0002' },
      ],
    });
  });
});
