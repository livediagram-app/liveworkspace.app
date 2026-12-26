// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { copy, paste } from './clipboard';
import { harness, photoOf, solid } from './photo-test-utils';

// docs/specs/031-photo/photo-tools.md "The clipboard".
describe('a copy the browser kept off the system clipboard', () => {
  it('is what Paste takes, until something else is copied', async () => {
    const older = { raster: solid(3, 3, [1, 2, 3, 255]), bytes: 999, clipboard: true };
    const pasted = (h: ReturnType<typeof harness>) => {
      const id = paste(h.s, false, older)!;
      return h.s.raster(id).contentBounds()!.width;
    };
    const h = harness(photoOf(4, 4), { a: solid(4, 4, [7, 7, 7, 255]) });
    // jsdom has no clipboard to write to: as a browser that refuses.
    h.s.active = 'a';
    await copy(h.s);
    expect(pasted(h)).toBe(4);
    // A picture dropped on the photo is itself, whatever was copied.
    const dropped = paste(h.s, false, { raster: older.raster, bytes: 999 })!;
    expect(h.s.raster(dropped).contentBounds()!.width).toBe(3);
    window.dispatchEvent(new Event('blur'));
    expect(pasted(h)).toBe(3);
    h.s.active = 'a';
    await copy(h.s);
    window.dispatchEvent(new Event('copy'));
    expect(pasted(h)).toBe(3);
    // One it took: the picture there now is the newer.
    vi.stubGlobal('ClipboardItem', class {});
    vi.stubGlobal('navigator', { clipboard: { write: async () => {} } });
    h.s.active = 'a';
    await copy(h.s);
    vi.unstubAllGlobals();
    expect(pasted(h)).toBe(3);
  });
});
