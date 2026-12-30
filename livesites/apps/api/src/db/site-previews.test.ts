import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../types';
import { purgeSitePreviews } from './sites';

// When the index purges a site (an account closing, the Trash emptying; routes/internal-items.ts), its previews
// are liveworkspace's (liveworkspace/docs/specs/006-media/previews.md), so the purge asks the media service to drop them.

const { deletePreviews, purge } = vi.hoisted(() => ({ deletePreviews: vi.fn(), purge: vi.fn() }));
vi.mock('../media', () => ({
  mediaClient: (env: Env) => (env.MEDIA_KEY ? { deletePreviews, walkthroughs: { purge } } : null),
}));

describe('purgeSitePreviews (liveworkspace/docs/specs/006-media/previews.md "Purging")', () => {
  beforeEach(() => {
    deletePreviews.mockReset();
    purge.mockReset();
  });

  it("asks the media service to drop the site's previews", async () => {
    deletePreviews.mockResolvedValue(undefined);
    await purgeSitePreviews({ MEDIA_KEY: 'k' } as Env, 'd1');
    expect(deletePreviews).toHaveBeenCalledWith('d1');
    // And its walkthroughs (liveworkspace/docs/specs/006-media/walkthroughs.md "Deleting").
    expect(purge).toHaveBeenCalledWith('d1');
  });

  it('carries on when the service fails, and when there is none', async () => {
    deletePreviews.mockRejectedValue(new Error('down'));
    purge.mockRejectedValue(new Error('gone'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await expect(purgeSitePreviews({ MEDIA_KEY: 'k' } as Env, 'd1')).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith('[purge] previews not dropped', {
      siteId: 'd1',
      error: 'Error: down',
    });
    expect(warn).toHaveBeenCalledWith('[purge] walkthroughs not dropped', {
      siteId: 'd1',
      error: 'Error: gone',
    });
    await expect(purgeSitePreviews({} as Env, 'd1')).resolves.toBeUndefined();
    warn.mockRestore();
  });
});
