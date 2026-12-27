import { afterEach, describe, expect, it, vi } from 'vitest';
import { steadyCopy } from './steady-copy';

// Each product's docs/specs/006-*/offline-mode.md "Take offline": nothing saved while the copy is made is lost with
// the server's copy.
afterEach(() => vi.restoreAllMocks());

const wait = () => Promise.resolve();
const refuse = () => new Error('still saving');

describe('steadyCopy', () => {
  it('is made once when nothing changes meanwhile', async () => {
    const copy = vi.fn(async () => ({ savedAt: 5 }));
    const made = await steadyCopy({
      copy,
      savedAtNow: async () => 5,
      saving: () => false,
      refuse,
      wait,
    });
    expect(made.savedAt).toBe(5);
    expect(copy).toHaveBeenCalledTimes(1);
  });

  it('is made again when a save landed while it was made, or one is still on its way', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    let server = 5;
    let saving = false;
    let round = 0;
    const copy = vi.fn(async () => {
      const savedAt = server;
      round += 1;
      if (round === 1) server = 6;
      saving = round === 2;
      return { savedAt };
    });
    const made = await steadyCopy({
      copy,
      savedAtNow: async () => server,
      saving: () => saving,
      refuse,
      wait,
    });
    expect(copy).toHaveBeenCalledTimes(3);
    expect(made.savedAt).toBe(6);
  });

  it('refuses once it has gone stale three times', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    let server = 1;
    const copy = vi.fn(async () => ({ savedAt: server++ }));
    await expect(
      steadyCopy({ copy, savedAtNow: async () => server, saving: () => false, refuse, wait }),
    ).rejects.toThrow('still saving');
    expect(copy).toHaveBeenCalledTimes(3);
  });
});
