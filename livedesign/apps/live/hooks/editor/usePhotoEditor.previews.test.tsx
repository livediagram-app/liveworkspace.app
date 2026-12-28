// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { layOutPages, newPhotoPage, type Tab } from '@livedesign/design';
import { PHOTO_PREVIEW_DELAY_MS, photosOf, type Photo } from '@livedesign/photo-engine';
import { createStateStore } from '@liveworkspace/workbench/lib/state-store';
import { createViewportStore } from '@liveworkspace/workbench/lib/viewport-store';
import { OWED_PREVIEWS_KEY } from '@/lib/photo-editor/owed-previews-key';
import { owedPreviewsSaved } from '@/lib/photo-editor/owed-previews';
import { photoUploads } from '@/lib/photo-editor/upload-queue';
import type { PagesModeView } from './usePagesMode';
import { usePhotoEditor } from './usePhotoEditor';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
// The encoder's worker stands aside: a preview is named by its first pixel, so a test can say what of.
vi.mock('@/lib/photo-editor/runtime', async (original) => ({
  ...(await original<typeof import('@/lib/photo-editor/runtime')>()),
  encodePreview: async (r: { width: number; height: number; data: Uint8ClampedArray }) => {
    encodes.push(`${r.width}x${r.height}`);
    meanwhile?.();
    return {
      id: named(r.data[0]!),
      type: 'image/png',
      bytes: new Uint8Array([1]),
    };
  },
}));
const encodes: string[] = [];
// Something that happens while a preview is being encoded.
let meanwhile: (() => void) | null = null;
const named = (v: number) => v.toString(16).padStart(22, '0');

// docs/specs/031-photo/photo-store.md "Previews": what every place off the editor draws a photo from, so it is made
// again after every change of this person's: also after they leave the page, and after an undo or a redo.
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  encodes.length = 0;
  meanwhile = null;
  vi.spyOn(photoUploads, 'enqueue').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const grey = (v: number) => `#${v.toString(16).padStart(2, '0').repeat(3)}`;
const filled = (v: number, preview?: string): Photo => ({
  width: 4,
  height: 2,
  layers: [
    {
      id: 'ly-0000000f',
      name: 'Fill',
      layerKind: 'fill',
      fill: { kind: 'solid', colour: grey(v) },
    },
  ],
  ...(preview ? { preview } : {}),
});

const started = () =>
  [
    {
      id: 't',
      elements: [],
      pages: [newPhotoPage('one'), newPhotoPage('two')],
      photos: { one: filled(1, named(1)), two: filled(9, named(9)) },
    },
  ] as unknown as Tab[];

type Rights = { canEdit?: boolean; editable?: boolean; lockedTabIds?: readonly string[] };

async function setup(from: Tab[] = started(), rights: Rights = {}) {
  let tabs = from;
  let depth = 0;
  // An edit is a step (its state before kept); a preview's write is none.
  const past: Tab[][] = [];
  const future: Tab[][] = [];
  const chosenPage = createStateStore<string | null>('one');
  const view = { focusPage: chosenPage.set, chosenPage, edit: {} } as unknown as PagesModeView;
  const viewport = createViewportStore(1);
  const laidOut = (tab: Tab) =>
    layOutPages(tab.pages as never).map((p) => ({ ...p, kind: 'photo' as const }));
  const scope = { ownerId: 'o', designId: 'd' } as never;
  const commitTabs = (map: (ts: Tab[]) => Tab[]) => {
    past.push(tabs);
    tabs = map(tabs);
    depth++;
  };
  const tickTabs = (map: (ts: Tab[]) => Tab[]) => {
    tabs = map(tabs);
  };
  const fixed = {
    pagesModeView: view,
    commitTabs,
    tickTabs,
    markCheckpoint: vi.fn(),
    cancelToCheckpoint: vi.fn(),
    undo: vi.fn(),
    redo: vi.fn(),
    branch: 0,
    // Both pages in view, so the one gone to is the one in focus.
    visibleRect: () => ({ x: -1e4, y: -1e4, width: 1e5, height: 1e5 }),
    viewport,
    scope,
    canEdit: true,
    canInspect: true,
    editable: true,
    tabIds: from.map((t) => t.id),
    lockedTabIds: [],
    ...rights,
    presence: { publish: vi.fn(), on: () => [] },
    toast: { warning: vi.fn(), action: vi.fn(), error: vi.fn() } as never,
    requestFit: vi.fn(),
  };
  const hook = renderHook(
    ({ tab, at }: { tab: Tab; at: number }) =>
      usePhotoEditor({ ...fixed, pages: laidOut(tab), activeTab: tab, depth: at }),
    { initialProps: { tab: tabs[0]!, at: 0 } },
  );
  let open = 0;
  const render = () => hook.rerender({ tab: tabs[open]!, at: depth });
  const wait = async (ms: number) => {
    // The state written lands as it is written, as the editor's does.
    for (let t = 0; t < ms; t += 100) {
      await act(() => vi.advanceTimersByTimeAsync(100));
      render();
    }
  };
  // The engine arrives (a real import, so real time).
  await act(() => vi.dynamicImportSettled());
  render();
  const step = (from: Tab[][], to: Tab[][], by: number) => {
    to.push(tabs);
    tabs = from.pop()!;
    depth += by;
    render();
  };
  return {
    hook,
    wait,
    // The design closed: its tab as the server holds it.
    close: () => {
      hook.unmount();
      return tabs;
    },
    steps: () => past.length,
    allow: (now: Rights) => {
      Object.assign(fixed, now);
      render();
    },
    fill: (v: number) => {
      const s = hook.result.current.photo.session!;
      act(() => s.commitStack({ ...s.photo, layers: filled(v).layers }, 'Fill'));
      render();
    },
    // Another tab of the design opened, or this one again.
    openTab: (at: number) => {
      open = at;
      render();
    },
    undo: () => step(past, future, -1),
    redo: () => step(future, past, 1),
    // Someone else's change arrives: no step of this person's.
    peer: (v: number, draw = true) => {
      const photos = { ...(tabs[0]!.photos as Record<string, Photo>), one: filled(v, named(1)) };
      tabs = [{ ...tabs[0]!, photos }];
      if (draw) render();
    },
    goTo: (id: string) => {
      act(() => chosenPage.set(id));
      act(() => viewport.setOffset({ x: Math.random(), y: 0 }));
      render();
      expect(hook.result.current.photo.focusId).toBe(id);
    },
    layers: (id: string) => photosOf(tabs[0])[id]?.layers,
    preview: (id = 'one') => photosOf(tabs[0])[id]?.preview,
  };
}

const SOON = PHOTO_PREVIEW_DELAY_MS + 1000;

describe('a photo page’s preview', () => {
  it('is made again a moment after a change, once', async () => {
    const e = await setup();
    e.fill(2);
    e.fill(3);
    await e.wait(SOON);
    expect(e.preview()).toBe(named(3));
    expect(encodes).toHaveLength(1);
  });

  it('is made though the person has gone on to another photo page', async () => {
    const e = await setup();
    e.fill(2);
    e.goTo('two');
    e.fill(8);
    await e.wait(SOON);
    expect(e.preview('one')).toBe(named(2));
    expect(e.preview('two')).toBe(named(8));
  });

  it('is made again after an undo to a change that never had one, and after its redo', async () => {
    const e = await setup();
    e.fill(2);
    e.fill(3);
    await e.wait(SOON);
    e.undo();
    await e.wait(SOON);
    expect(e.preview()).toBe(named(2));
    e.fill(4);
    e.undo();
    e.redo();
    await e.wait(SOON);
    expect(e.preview()).toBe(named(4));
  });

  it('is made again after an undo from another page', async () => {
    const e = await setup();
    e.fill(2);
    e.fill(3);
    await e.wait(SOON);
    e.goTo('two');
    e.undo();
    await e.wait(SOON);
    expect(e.preview('one')).toBe(named(2));
  });

  it('is left to whoever made the change when that was someone else', async () => {
    const e = await setup();
    e.peer(5);
    await e.wait(SOON);
    expect(encodes).toHaveLength(0);
  });

  it('never lands on a photo someone else changed while it was being made', async () => {
    const e = await setup();
    e.fill(2);
    e.goTo('two');
    meanwhile = () => e.peer(5, false);
    await e.wait(SOON);
    expect(encodes).toHaveLength(1);
    expect(e.preview('one')).toBe(named(1));
    expect(e.layers('one')).toEqual(filled(5).layers);
  });

  describe('owed as the design closes', () => {
    const owed = () => JSON.parse(localStorage.getItem(OWED_PREVIEWS_KEY) ?? '[]') as unknown[];
    const closedSoon = async () => {
      const e = await setup();
      e.fill(2);
      await e.wait(500);
      const tabs = e.close();
      expect(photosOf(tabs[0]).one!.preview).toBe(named(1));
      return tabs;
    };

    it('is made when the tab is next open, with no undo step, and then forgotten', async () => {
      const tabs = await closedSoon();
      const e = await setup(tabs);
      e.goTo('two');
      await e.wait(SOON);
      expect(e.preview('one')).toBe(named(2));
      expect(e.preview('two')).toBe(named(9));
      expect(encodes).toHaveLength(1);
      expect(e.steps()).toBe(0);
      // Until a save carries it, a close would lose it again.
      expect(owed()).toHaveLength(1);
      owedPreviewsSaved('d', e.close()[0]!);
      expect(owed()).toEqual([]);
    });

    it.each([
      ['a Viewer', { canEdit: false }],
      ['a locked tab', { editable: false }],
    ])('waits while it is open for %s', async (_who, rights) => {
      const e = await setup(await closedSoon(), rights);
      await e.wait(SOON);
      expect(encodes).toHaveLength(0);
      expect(owed()).toHaveLength(1);
    });

    it('waits for the unlock when the tab is locked before it is made', async () => {
      const e = await setup();
      e.fill(2);
      e.allow({ editable: false });
      await e.wait(SOON);
      expect(encodes).toHaveLength(0);
      e.allow({ editable: true });
      await e.wait(SOON);
      expect(e.preview('one')).toBe(named(2));
    });

    const two = () => [...started(), { ...started()[0]!, id: 't2' }];

    it('is made though another tab is open', async () => {
      const e = await setup(two());
      e.fill(2);
      e.openTab(1);
      await e.wait(SOON);
      expect(e.preview('one')).toBe(named(2));
    });

    it.each<[string, Rights, Rights]>([
      ['its tab is locked', { lockedTabIds: ['t'] }, { lockedTabIds: [] }],
      ['editing is taken away', { canEdit: false }, { canEdit: true }],
    ])('waits when %s while another tab is open', async (_what, shut, given) => {
      const e = await setup(two());
      e.fill(2);
      e.openTab(1);
      e.allow(shut);
      await e.wait(SOON);
      expect(encodes).toHaveLength(0);
      expect(e.preview('one')).toBe(named(1));
      expect(owed()).toHaveLength(1);
      e.allow(given);
      e.openTab(0);
      await e.wait(SOON);
      expect(e.preview('one')).toBe(named(2));
    });

    it('is forgotten when someone else has made one since', async () => {
      const [tab] = await closedSoon();
      const photos = { ...(tab!.photos as Record<string, Photo>), one: filled(5, named(5)) };
      const e = await setup([{ ...tab!, photos }]);
      await e.wait(SOON);
      expect(encodes).toHaveLength(0);
      expect(e.preview('one')).toBe(named(5));
      expect(owed()).toEqual([]);
    });

    it('is forgotten when its page has gone', async () => {
      const [tab] = await closedSoon();
      const photos = { two: filled(9, named(9)) };
      const e = await setup([{ ...tab!, pages: [newPhotoPage('two')], photos }]);
      await e.wait(SOON);
      expect(encodes).toHaveLength(0);
      expect(owed()).toEqual([]);
    });
  });
});
