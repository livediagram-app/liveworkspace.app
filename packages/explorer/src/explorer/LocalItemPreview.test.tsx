// An Offline item's picture (LocalItemPreview.tsx, one-explorer.md "Offline previews"): the drawing its app keeps in
// this browser, with the Offline mark on its corner, else Offline's picture; a host that can draw is asked for a
// missing or stale one, once per change, and its answer is kept for every Explorer on the origin.
import { act, render, screen, waitFor } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex } from '../test/fakeClient';
import { writeThisBrowserStore, type ThisBrowserItem } from '../this-browser';
import {
  __resetThisBrowserPreviews,
  putThisBrowserPreview,
  readThisBrowserPreview,
  type ThisBrowserDrawing,
} from '../this-browser-previews';
import { Explorer } from './Explorer';
import { __resetLocalItemPreviews, previewBoxClass } from './LocalItemPreview';
import { useThisBrowserList, type ThisBrowserHost } from './ThisBrowser';

const APP = 'liveplanner' as const;

const local = (n: number, extra: Partial<ThisBrowserItem> = {}): ThisBrowserItem => ({
  id: `item-${n}`,
  title: `Local ${n}`,
  createdAt: 1_000 + n,
  updatedAt: 2_000 + n,
  lastOpenedAt: null,
  trashedAt: null,
  ...extra,
});

type Draw = ThisBrowserHost['drawPreview'];

function Live({ drawPreview }: { drawPreview?: Draw }) {
  const items = useThisBrowserList(APP);
  return (
    <Explorer
      app={APP}
      client={createFakeIndex().client}
      view={{ kind: 'offline' }}
      onNavigate={() => {}}
      itemHref={(item) => `/project/${item.id}`}
      onCreate={() => {}}
      viewerId="user_me"
      heroHidden
      thisBrowser={{
        items,
        itemHref: (item) => `/project/${item.id}`,
        ...(drawPreview ? { drawPreview } : {}),
      }}
    />
  );
}

const pictureOf = async (id: string) => {
  const row = await screen.findByText(`Local ${id.slice(5)}`);
  return row.closest('[data-this-browser-row]')!.querySelector('[data-local-item-preview]')!;
};

const ART: ThisBrowserDrawing = { light: '<svg>light</svg>', dark: '<svg>dark</svg>' };

beforeEach(() => {
  __resetThisBrowserPreviews();
  __resetLocalItemPreviews();
  vi.stubGlobal('indexedDB', new IDBFactory());
});

afterEach(() => {
  __resetThisBrowserPreviews();
  __resetLocalItemPreviews();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('an Offline item’s picture', () => {
  it('is Offline’s picture while nothing is kept and the host can’t draw', async () => {
    writeThisBrowserStore(APP, { items: [local(1)], folders: [] });
    render(<Live />);
    const picture = await pictureOf('item-1');
    await new Promise((r) => setTimeout(r, 30));
    expect(picture.getAttribute('data-local-item-preview')).toBe('offline');
    expect(picture.querySelector('[data-local-preview]')).not.toBeNull();
  });

  it('is the kept drawing in each appearance, with the Offline mark', async () => {
    writeThisBrowserStore(APP, { items: [local(1)], folders: [] });
    await putThisBrowserPreview(APP, 'item-1', { version: 2_001, ...ART });
    const made = new Map<string, Blob>();
    const real = URL.createObjectURL.bind(URL);
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      const url = real(blob);
      made.set(url, blob as Blob);
      return url;
    });
    render(<Live />);
    const picture = await pictureOf('item-1');
    await waitFor(() => expect(picture.getAttribute('data-local-item-preview')).toBe('drawn'));
    const [light, dark] = [...picture.querySelectorAll('img')];
    expect(await made.get(light!.getAttribute('src')!)?.text()).toBe('<svg>light</svg>');
    expect(await made.get(dark!.getAttribute('src')!)?.text()).toBe('<svg>dark</svg>');
    expect(made.get(light!.getAttribute('src')!)?.type).toBe('image/svg+xml');
    expect(light!.className).toContain('dark:hidden');
    expect(dark!.className).toContain('dark:block');
    expect(picture.querySelector('[data-offline-mark]')).not.toBeNull();
  });

  it('draws as a data address where the browser makes no blob addresses', async () => {
    writeThisBrowserStore(APP, { items: [local(1)], folders: [] });
    await putThisBrowserPreview(APP, 'item-1', { version: 2_001, ...ART });
    const real = URL.createObjectURL;
    Object.defineProperty(URL, 'createObjectURL', { value: undefined, configurable: true });
    try {
      render(<Live />);
      const picture = await pictureOf('item-1');
      await waitFor(() => expect(picture.getAttribute('data-local-item-preview')).toBe('drawn'));
      const src = picture.querySelector('img')!.getAttribute('src')!;
      expect(src.startsWith('data:image/svg+xml')).toBe(true);
      expect(decodeURIComponent(src)).toContain('<svg>light</svg>');
    } finally {
      Object.defineProperty(URL, 'createObjectURL', { value: real, configurable: true });
    }
  });

  it('asks a host that can draw for a missing one, keeps its answer and shows it', async () => {
    writeThisBrowserStore(APP, { items: [local(1)], folders: [] });
    const draw = vi.fn(async () => ART);
    render(<Live drawPreview={draw} />);
    const picture = await pictureOf('item-1');
    await waitFor(() => expect(picture.getAttribute('data-local-item-preview')).toBe('drawn'));
    expect(draw).toHaveBeenCalledTimes(1);
    expect(draw).toHaveBeenCalledWith(expect.objectContaining({ id: 'item-1' }));
    expect(await readThisBrowserPreview(APP, 'item-1')).toEqual({ version: 2_001, ...ART });
  });

  it('asks again for one drawn before the item’s last change', async () => {
    writeThisBrowserStore(APP, { items: [local(1)], folders: [] });
    await putThisBrowserPreview(APP, 'item-1', { version: 1, ...ART });
    const draw = vi.fn(async () => ({ light: '<svg>new</svg>', dark: '<svg>new-dark</svg>' }));
    render(<Live drawPreview={draw} />);
    await waitFor(() => expect(draw).toHaveBeenCalledTimes(1));
    await waitFor(async () =>
      expect((await readThisBrowserPreview(APP, 'item-1'))?.light).toBe('<svg>new</svg>'),
    );
  });

  it('keeps "nothing to show" too, so the host is asked once per change', async () => {
    writeThisBrowserStore(APP, { items: [local(1)], folders: [] });
    const draw = vi.fn(async () => null);
    const { unmount } = render(<Live drawPreview={draw} />);
    await waitFor(async () =>
      expect(await readThisBrowserPreview(APP, 'item-1')).toEqual({
        version: 2_001,
        light: '',
        dark: '',
      }),
    );
    const picture = await pictureOf('item-1');
    expect(picture.getAttribute('data-local-item-preview')).toBe('offline');
    unmount();
    __resetLocalItemPreviews();
    render(<Live drawPreview={draw} />);
    await pictureOf('item-1');
    await new Promise((r) => setTimeout(r, 120));
    expect(draw).toHaveBeenCalledTimes(1);
  });

  it('keeps nothing when the host’s drawing fails', async () => {
    writeThisBrowserStore(APP, { items: [local(1)], folders: [] });
    const draw = vi.fn(async (): Promise<ThisBrowserDrawing> => {
      throw new Error('no record');
    });
    render(<Live drawPreview={draw} />);
    await waitFor(() => expect(draw).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 30));
    expect(await readThisBrowserPreview(APP, 'item-1')).toBeNull();
    expect((await pictureOf('item-1')).getAttribute('data-local-item-preview')).toBe('offline');
  });

  it('reads the store only once its box nears the screen', async () => {
    writeThisBrowserStore(APP, { items: [local(1)], folders: [] });
    await putThisBrowserPreview(APP, 'item-1', { version: 2_001, ...ART });
    const seen: ((entries: { isIntersecting: boolean }[]) => void)[] = [];
    const disconnect = vi.fn();
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: (entries: { isIntersecting: boolean }[]) => void) {
          seen.push(cb);
        }
        observe() {}
        disconnect = disconnect;
      },
    );
    const draw = vi.fn(async () => ART);
    render(<Live drawPreview={draw} />);
    const picture = await pictureOf('item-1');
    await new Promise((r) => setTimeout(r, 30));
    expect(picture.getAttribute('data-local-item-preview')).toBe('offline');
    act(() => seen.forEach((cb) => cb([{ isIntersecting: false }])));
    await new Promise((r) => setTimeout(r, 30));
    expect(picture.getAttribute('data-local-item-preview')).toBe('offline');
    act(() => seen.forEach((cb) => cb([{ isIntersecting: true }])));
    await waitFor(() => expect(picture.getAttribute('data-local-item-preview')).toBe('drawn'));
    expect(disconnect).toHaveBeenCalled();
    expect(draw).not.toHaveBeenCalled();
  });

  it('shows a drawing kept while it is on screen', async () => {
    writeThisBrowserStore(APP, { items: [local(1)], folders: [] });
    render(<Live />);
    const picture = await pictureOf('item-1');
    await new Promise((r) => setTimeout(r, 30));
    expect(picture.getAttribute('data-local-item-preview')).toBe('offline');
    await putThisBrowserPreview(APP, 'item-1', { version: 2_001, ...ART });
    await waitFor(() => expect(picture.getAttribute('data-local-item-preview')).toBe('drawn'));
  });
});

describe('the picture’s box', () => {
  it('keeps a caller’s own placing, else is the drawing’s positioned box', () => {
    expect(previewBoxClass('absolute inset-0', true, false).split(' ')).not.toContain('relative');
    expect(previewBoxClass('h-full w-full', true, false).split(' ')).toContain('relative');
    expect(previewBoxClass('fixed', false, false).split(' ')).not.toContain('relative');
  });

  it('frames a drawing only in a row’s bare square', () => {
    expect(previewBoxClass('h-8 w-8', true, true)).toContain('border-slate-200');
    expect(previewBoxClass('h-8 w-8', true, false)).not.toContain('border');
    expect(previewBoxClass('h-8 w-8', false, true)).not.toContain('border');
    expect(previewBoxClass('h-8 w-8', false, false)).not.toContain('bg-white');
  });

  it('frames the drawn rows of the Offline list', async () => {
    writeThisBrowserStore(APP, { items: [local(1)], folders: [] });
    await putThisBrowserPreview(APP, 'item-1', { version: 2_001, ...ART });
    render(<Live />);
    const picture = await pictureOf('item-1');
    await waitFor(() => expect(picture.getAttribute('data-local-item-preview')).toBe('drawn'));
    expect(picture.className).toContain('border-slate-200');
  });
});
