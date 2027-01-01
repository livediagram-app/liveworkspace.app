import { IndexError } from '@liveworkspace/index-client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// A share link's resolve when the index refuses it, and when the index gives no answer
// (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Grants").

const grants = vi.hoisted(() => ({
  planGrant: vi.fn(async () => null),
  planGrantRefusal: vi.fn(),
  planGrantRefusalDomains: vi.fn(() => null),
  withPlanGrant: vi.fn((_base: string, input: string) => fetch(input)),
}));
const index = vi.hoisted(() => ({ resolveShare: vi.fn() }));

vi.mock('./plan-grants', () => grants);
vi.mock('@liveworkspace/workbench/lib/index-client', () => ({ indexClient: index }));

const { apiLoadShared } = await import('./share');

beforeEach(() => vi.clearAllMocks());

describe('apiLoadShared', () => {
  it('knows a website’s link held to one tab, which offers no copy and opens no room', async () => {
    grants.planGrant.mockResolvedValueOnce({ level: 'view', tabId: 't1' } as never);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        Response.json(
          String(url).includes('/share/')
            ? { community: { site: true } }
            : { project: { id: 'D1' } },
        ),
      ),
    );
    const shared = await apiLoadShared('CODE3', 'u1', 'D1');
    expect(shared).toMatchObject({ tabId: 't1', community: { site: true } });
    vi.unstubAllGlobals();
  });

  it('opens nothing for a link the index does not know or turned off', async () => {
    grants.planGrantRefusal.mockReturnValue('not_found');
    expect(await apiLoadShared('CODE1', 'u1', 'D1')).toBeNull();
    index.resolveShare.mockRejectedValue(new IndexError(404, 'not_found'));
    expect(await apiLoadShared('CODE2', 'u1')).toBeNull();
  });

  it('throws when the index gave no answer, so the editor shows its load error, not Link Not Valid', async () => {
    grants.planGrantRefusal.mockReturnValue(null);
    await expect(apiLoadShared('CODE9', 'u1', 'D1')).rejects.toThrow('no answer');
    index.resolveShare.mockRejectedValue(new IndexError(503, 'unknown'));
    await expect(apiLoadShared('CODE10', 'u1')).rejects.toThrow('503');
  });
});
