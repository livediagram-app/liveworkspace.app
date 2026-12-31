// Our own files on a site (docs/specs/030-site/video-and-embeds.md "Our own files: who sees what").
import { IndexError } from '@liveworkspace/index-client';
import { buildSection } from '@livesites/templates/site';
import { describe, expect, it, vi } from 'vitest';
import {
  embedOfFile,
  shareErrorWords,
  SHARE_WORDS,
  showAllTabs,
  stopSharing,
  waitingIn,
  type FileEmbed,
} from './media-edits';

const file: FileEmbed = {
  kind: 'file',
  app: 'liveplanner',
  itemId: 'plan-1',
  code: 'SITECODE',
  title: 'Launch Plan',
  poster: 'data:image/webp;base64,AAAA',
  tab: { id: 'tab-1', name: 'Board' },
};
const client = () => ({
  createShareLink: vi.fn(async () => ({ link: { code: 'SITECODE' } })) as never,
  revokeShareLink: vi.fn(async () => undefined) as never,
  updateShareLink: vi.fn(async () => ({})) as never,
});

describe('a file on a site', () => {
  it('is shared on the one tab chosen', async () => {
    const c = client();
    const embed = await embedOfFile(
      {
        liveItem: { app: 'liveplanner', itemId: 'plan-1' },
        liveName: 'Launch Plan',
        liveTab: { id: 'tab-1', name: 'Board' },
      },
      'site-1',
      c,
    );
    expect(c.createShareLink).toHaveBeenCalledWith('plan-1', { siteId: 'site-1', tabId: 'tab-1' });
    expect(embed).toMatchObject({ code: 'SITECODE', tab: { id: 'tab-1' } });
  });

  it('stops being shared at once, and keeps no code or picture', async () => {
    const c = client();
    const after = await stopSharing(file, c);
    expect(c.revokeShareLink).toHaveBeenCalledWith('SITECODE');
    expect(after.code).toBe('');
    expect(after.poster).toBeUndefined();
    // A link that had gone already is as asked; any other failure is said.
    const gone = {
      ...c,
      revokeShareLink: vi.fn().mockRejectedValue(new IndexError(404, 'not_found')),
    };
    expect((await stopSharing(file, gone as never)).code).toBe('');
    const refused = {
      ...c,
      revokeShareLink: vi.fn().mockRejectedValue(new IndexError(403, 'forbidden')),
    };
    await expect(stopSharing(file, refused as never)).rejects.toThrow();
  });

  it('opens to every tab by its link', async () => {
    const c = client();
    expect((await showAllTabs(file, c)).tab).toBeUndefined();
    expect(c.updateShareLink).toHaveBeenCalledWith('SITECODE', { tabId: null });
  });

  it('says why it can’t be', () => {
    expect(shareErrorWords(new IndexError(404, 'not_found'))).toBe(SHARE_WORDS.notAllowed);
    expect(shareErrorWords(new IndexError(409, 'share_link_limit'))).toBe(SHARE_WORDS.limit);
    expect(shareErrorWords(new Error('x'))).toBe(SHARE_WORDS.failed);
  });
});

describe('a new Media section', () => {
  it('asks for its first video or embed', () => {
    expect(waitingIn(buildSection('video.stage').root)?.mode).toBe('video');
    expect(waitingIn(buildSection('embed.tabs').root)?.mode).toBe('embed');
    expect(waitingIn(buildSection('hero.split').root)).toBeNull();
  });
});
