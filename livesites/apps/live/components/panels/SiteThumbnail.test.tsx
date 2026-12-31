// @vitest-environment jsdom

// A site's snapshot thumbnail (docs/specs/006-site/site-snapshots.md): fetched once in view,
// shown when it lands, and a new version never shows the previous one's (revoked) image.

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SiteThumbnail } from './SiteThumbnail';
import { resetThumbnailCache } from '@liveworkspace/workbench/lib/thumbnail-cache';

type Result = { url: string; backgroundColor: string | null } | null;
const pending: ((r: Result) => void)[] = [];
vi.mock('@/lib/api-client', () => ({
  apiFetchSiteThumbnailUrl: () => new Promise<Result>((resolve) => pending.push(resolve)),
}));

beforeAll(() => {
  // Everything is in view at once.
  globalThis.IntersectionObserver = class {
    private cb: IntersectionObserverCallback;
    // The real signature, options included, so a caller passing them is calling what it calls.
    readonly options: IntersectionObserverInit | undefined;
    constructor(cb: IntersectionObserverCallback, options?: IntersectionObserverInit) {
      this.cb = cb;
      this.options = options;
    }
    observe() {
      this.cb([{ isIntersecting: true } as IntersectionObserverEntry], this as never);
    }
    disconnect() {}
    unobserve() {}
    takeRecords() {
      return [];
    }
  } as unknown as typeof IntersectionObserver;
  URL.revokeObjectURL = vi.fn();
});
beforeEach(() => {
  pending.length = 0;
  resetThumbnailCache();
});
afterEach(() => cleanup());

const thumb = (version: number) => <SiteThumbnail ownerId="me" siteId="d1" version={version} />;
const img = () => document.querySelector('img');
const loader = () => document.querySelector('[data-site-sketch="loading"]');

describe('SiteThumbnail', () => {
  it('shows the snapshot once it lands', async () => {
    render(thumb(1));
    expect(img()).toBeNull();
    await act(async () => pending[0]!({ url: 'blob:one', backgroundColor: '#fff' }));
    expect(img()?.getAttribute('src')).toBe('blob:one');
  });

  it('drops the previous image while a new version loads', async () => {
    const { rerender } = render(thumb(1));
    await act(async () => pending[0]!({ url: 'blob:one', backgroundColor: null }));
    rerender(thumb(2));
    expect(img()).toBeNull();
    await act(async () => pending[1]!({ url: 'blob:two', backgroundColor: null }));
    expect(img()?.getAttribute('src')).toBe('blob:two');
  });

  it('shows an empty design as undrawn at once, and never asks for its snapshot', () => {
    const { container } = render(<SiteThumbnail ownerId="me" siteId="d1" version={1} empty />);
    expect(pending).toHaveLength(0);
    expect(loader()).toBeNull();
    expect(container.textContent).not.toBe('');
  });

  it('asks once a site that was empty has something drawn', async () => {
    const { rerender } = render(<SiteThumbnail ownerId="me" siteId="d1" version={1} empty />);
    rerender(<SiteThumbnail ownerId="me" siteId="d1" version={2} />);
    expect(pending).toHaveLength(1);
    await act(async () => pending[0]!({ url: 'blob:two', backgroundColor: null }));
    expect(img()?.getAttribute('src')).toBe('blob:two');
  });

  it('captions a site with no snapshot', async () => {
    const { container } = render(thumb(1));
    await act(async () => pending[0]!(null));
    expect(img()).toBeNull();
    expect(container.textContent).not.toBe('');
  });

  it('crossfades from the loader once the snapshot has decoded, in CSS with no timer', async () => {
    const timers = vi.spyOn(globalThis, 'setTimeout');
    render(thumb(1));
    expect(loader()).not.toBeNull();
    await act(async () => pending[0]!({ url: 'blob:one', backgroundColor: '#ffffff' }));
    // Fetched but not yet decoded: the picture waits, invisible, over the
    // loader, so there is never a blank frame between the two.
    expect(img()?.hasAttribute('data-preview-shown')).toBe(false);
    expect(loader()).not.toBeNull();
    fireEvent.load(img()!);
    // Decoded: it fades in (no instant swap) while the loader fades out beneath it, with its own background.
    expect(img()?.hasAttribute('data-preview-shown')).toBe(true);
    expect(img()?.hasAttribute('data-preview-instant')).toBe(false);
    expect(loader()).not.toBeNull();
    expect(img()?.style.backgroundColor).toBe('rgb(255, 255, 255)');
    expect(timers).not.toHaveBeenCalled();
    timers.mockRestore();
  });

  it('shows the still placeholder, not the loader, for a site with no snapshot', async () => {
    render(thumb(1));
    await act(async () => pending[0]!(null));
    expect(loader()).toBeNull();
    expect(document.body.textContent).toContain('Nothing drawn yet');
    // A site's sketch, never livediagram's three nodes and connectors.
    expect(document.querySelector('[data-site-sketch="empty"]')).not.toBeNull();
  });

  it('paints a remount straight from the cache without refetching', async () => {
    const first = render(thumb(1));
    await act(async () => pending[0]!({ url: 'blob:one', backgroundColor: null }));
    first.unmount();
    render(thumb(1));
    expect(img()?.getAttribute('src')).toBe('blob:one');
    // No crossfade from a loader that was never needed.
    expect(img()?.hasAttribute('data-preview-instant')).toBe(true);
    expect(loader()).toBeNull();
    expect(pending).toHaveLength(1);
  });

  it('fetches once for two thumbnails of the same site', async () => {
    render(
      <>
        {thumb(1)}
        {thumb(1)}
      </>,
    );
    expect(pending).toHaveLength(1);
    await act(async () => pending[0]!({ url: 'blob:one', backgroundColor: null }));
    expect(document.querySelectorAll('img')).toHaveLength(2);
  });

  // A snapshot the browser cannot draw (a malformed SVG) shows the still placeholder, never a broken-image glyph, and a
  // remount (Home's tiles, a view switch) shows it at once from the cache without asking again.
  it('shows the still placeholder when the snapshot fails to decode, and remembers it', async () => {
    const first = render(thumb(1));
    await act(async () => pending[0]!({ url: 'blob:bad', backgroundColor: null }));
    fireEvent.error(img()!);
    expect(img()).toBeNull();
    expect(loader()).toBeNull();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:bad');
    first.unmount();
    render(thumb(1));
    expect(img()).toBeNull();
    expect(loader()).toBeNull();
    expect(pending).toHaveLength(1);
  });
});
