import { afterEach, describe, expect, it, vi } from 'vitest';
import { steadyCopy } from './steady-copy';

// Each product's docs/specs/006-*/offline-mode.md "Take offline": nothing saved while the copy is made is lost with
// the server's copy.
afterEach(() => vi.restoreAllMocks());

const refuse = () => new Error('still saving');

describe('steadyCopy', () => {
  it('is made once when nothing changes meanwhile', async () => {
    const copy = vi.fn(async () => ({ savedAt: 5 }));
    const made = await steadyCopy({
      copy,
      savedAtNow: async () => 5,
      refuse,
    });
    expect(made.savedAt).toBe(5);
    expect(copy).toHaveBeenCalledTimes(1);
  });

  it('is made again when a save landed while it was made', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    let server = 5;
    const copy = vi.fn(async () => {
      const savedAt = server;
      server = 6;
      return { savedAt };
    });
    const made = await steadyCopy({
      copy,
      savedAtNow: async () => server,
      refuse,
    });
    expect(copy).toHaveBeenCalledTimes(2);
    expect(made.savedAt).toBe(6);
  });

  it('refuses once it has gone stale three times', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    let server = 1;
    const copy = vi.fn(async () => ({ savedAt: server++ }));
    await expect(steadyCopy({ copy, savedAtNow: async () => server, refuse })).rejects.toThrow(
      'still saving',
    );
    expect(copy).toHaveBeenCalledTimes(3);
  });
});
