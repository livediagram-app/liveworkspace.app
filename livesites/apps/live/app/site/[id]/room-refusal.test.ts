import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LiveDoc } from '@livesites/api-schema';
import { SiteTrashedError } from '@/lib/site-trashed';

// A join the room turned away is explained over REST (docs/specs/013-workspace/trash.md): the editor repeats
// its own load (the share link for a visitor, the site for everyone else) and only a trashed answer
// counts. Anything else (a network blip, a password gate) leaves the editor as it is.
const apiLoadShared = vi.fn<typeof import('@/lib/api-client').apiLoadShared>();
const apiLoadSite = vi.fn<typeof import('@/lib/api-client').apiLoadSite>();
vi.mock('@/lib/api-client', () => ({
  apiLoadShared: (...a: Parameters<typeof apiLoadShared>) => apiLoadShared(...a),
  apiLoadSite: (...a: Parameters<typeof apiLoadSite>) => apiLoadSite(...a),
}));
const { joinRefusedBecauseTrashed } = await import('./room-refusal');

beforeEach(() => {
  apiLoadShared.mockReset();
  apiLoadSite.mockReset();
});

describe('joinRefusedBecauseTrashed', () => {
  it('asks for the site as its owner, and names a trashed one', async () => {
    apiLoadSite.mockRejectedValue(new SiteTrashedError('d1'));
    await expect(
      joinRefusedBecauseTrashed({ siteId: 'd1', selfId: 'me', shareCode: null }),
    ).resolves.toBe(true);
    expect(apiLoadSite).toHaveBeenCalledWith('me', 'd1');
    expect(apiLoadShared).not.toHaveBeenCalled();
  });

  it('asks through the share link for a visitor', async () => {
    apiLoadShared.mockRejectedValue(new SiteTrashedError('d1'));
    await expect(
      joinRefusedBecauseTrashed({ siteId: 'd1', selfId: 'me', shareCode: 'abc' }),
    ).resolves.toBe(true);
    expect(apiLoadShared).toHaveBeenCalledWith('abc', 'me', 'd1');
  });

  it('is not trashed when the site still loads, or the load fails for another reason', async () => {
    apiLoadSite.mockResolvedValue({ id: 'd1' } as LiveDoc);
    await expect(
      joinRefusedBecauseTrashed({ siteId: 'd1', selfId: 'me', shareCode: null }),
    ).resolves.toBe(false);
    apiLoadSite.mockRejectedValue(new Error('network'));
    await expect(
      joinRefusedBecauseTrashed({ siteId: 'd1', selfId: 'me', shareCode: null }),
    ).resolves.toBe(false);
  });

  // one-explorer.md "Put away while open in an embed": its connection was down when the file was archived.
  it('counts a file an embed can no longer open as gone, and never for the full editor', async () => {
    apiLoadShared.mockResolvedValue(null);
    apiLoadSite.mockRejectedValue(
      Object.assign(new Error('archived'), { status: 409, code: 'archived' }),
    );
    for (const shareCode of ['abc', null]) {
      const args = { siteId: 'd1', selfId: 'me', shareCode };
      await expect(joinRefusedBecauseTrashed({ ...args, embed: true })).resolves.toBe(true);
      await expect(joinRefusedBecauseTrashed(args)).resolves.toBe(false);
    }
    apiLoadSite.mockRejectedValue(new Error('network'));
    await expect(
      joinRefusedBecauseTrashed({ siteId: 'd1', selfId: 'me', shareCode: null, embed: true }),
    ).resolves.toBe(false);
  });
});
