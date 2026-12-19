// The words of the shared Sync and Sign In screens (tool-gate-copy.ts; liveworkspace/docs/specs/011-workbench/
// sync-and-sign-in-screens.md).
import { describe, expect, it } from 'vitest';
import { gateCopy, syncedToast } from './tool-gate-copy';

describe('gateCopy', () => {
  it('says Sync in the app’s own word', () => {
    const copy = gateCopy('sync', 'livedesign');
    expect(copy.title).toBe('Sync This Design');
    expect(copy.cta).toBe('Sync Design');
    expect(copy.asked).toBe('needs this design synced first.');
    expect(copy.benefits.map((b) => b.title)).toEqual([
      'Share a Link',
      'Edit Together Live',
      'On Every Device',
      'Never Lose a Version',
    ]);
  });

  it('keeps Space capitalised inside the sentence', () => {
    expect(gateCopy('sync', 'livehuddle').asked).toBe('needs this Space synced first.');
    expect(syncedToast('livehuddle')).toBe('Synced. Your Space is on livehuddle now.');
  });

  it('leads Sign In with the app’s AI, and leaves AI out while No AI is on', () => {
    expect(gateCopy('sign_in', 'livediagram').benefits[0]?.title).toBe('AI That Draws for You');
    expect(gateCopy('sign_in', 'livediagram', false).benefits.map((b) => b.title)).not.toContain(
      'AI That Draws for You',
    );
  });

  it('offers livehuddle Snapshots, not walkthroughs', () => {
    const titles = gateCopy('sign_in', 'livehuddle').benefits.map((b) => b.title);
    expect(titles).toContain('History and Snapshots');
    expect(titles).not.toContain('History and Walkthroughs');
  });

  it('keeps the footnotes short enough for one line', () => {
    for (const kind of ['sync', 'sign_in'] as const)
      expect(gateCopy(kind, 'livediagram').footnote.length).toBeLessThanOrEqual(50);
  });
});
