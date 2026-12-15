// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { layOutPages, pagesOf, type Tab } from '@livedocuments/document';
import type { PagesModeView } from '@/hooks/editor/usePagesMode';
import { cardStageOf, flashcardStage } from '@/lib/flashcard-stack';
import {
  everyPageView,
  GIF_PAGES_SHOWN_WAIT_MS,
  holdEveryPageShown,
  useEveryPageShown,
  whenPagesShown,
} from './every-page-shown';
import { GifExportError } from './gif-export-error';
import { snapshotPage } from './page-snapshot';

// docs/specs/020-import-export/blueprints/animated-gif-export.md "The hook" (Every page shown), Work Tracker 1859.
const deck = {
  id: 't',
  name: 'Deck',
  elements: [],
  pages: Array.from({ length: 5 }, (_, i) => ({
    id: `s${i}`,
    orientation: 'landscape',
    kind: 'slide',
    size: 'slide',
  })),
} as unknown as Tab;
const slides = layOutPages(pagesOf(deck));
// A slide deck stacked from Contents Options, Slide 1 in front.
const stacked = {
  pages: slides,
  cardStage: cardStageOf(slides, 's0')!,
  theme: 'x',
} as unknown as PagesModeView;

// The canvas as it draws the world layers' view: a sheet for each page it shows.
function drawCanvas(view: PagesModeView) {
  document.body.innerHTML = `<main data-canvas-root><div data-canvas-content>${flashcardStage(view)
    .pages.map((p) => `<div data-page-id="${p.id}">${p.id}</div>`)
    .join('')}</div></main>`;
}
const options = {
  width: 960,
  height: 540,
  fontCss: '',
  css: '',
  images: { dataUrl: async (u: string) => u },
};

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('a stacked slide deck in a GIF', () => {
  it('drew only the slide in front, so every other slide failed as page-missing (the bug)', async () => {
    drawCanvas(stacked);
    expect(document.querySelectorAll('[data-page-id]')).toHaveLength(1);
    await expect(snapshotPage('s2', options)).rejects.toEqual(new GifExportError('page-missing'));
  });

  it('draws every slide while the panel shows every page, and each one snapshots', async () => {
    drawCanvas(everyPageView(stacked));
    expect(document.querySelectorAll('[data-page-id]')).toHaveLength(5);
    for (const s of slides) await expect(snapshotPage(s.id, options)).resolves.toBeTruthy();
  });

  it('still fails as page-missing for a slide that really is gone', async () => {
    drawCanvas(everyPageView(stacked));
    await expect(snapshotPage('deleted', options)).rejects.toEqual(
      new GifExportError('page-missing'),
    );
  });
});

describe('everyPageView', () => {
  it('drops the stack and keeps the rest of the view', () => {
    const view = everyPageView(stacked);
    expect(view.cardStage).toBeUndefined();
    expect(view.pages).toBe(slides);
    expect(view.theme).toBe(stacked.theme);
  });

  it('gives a view that is not a stack back as it is', () => {
    const row = { pages: slides } as unknown as PagesModeView;
    expect(everyPageView(row)).toBe(row);
  });
});

describe('holdEveryPageShown', () => {
  it('shows every page while anyone holds it, and a release counts once', () => {
    const { result } = renderHook(() => useEveryPageShown());
    expect(result.current).toBe(false);
    let a = () => {};
    let b = () => {};
    act(() => {
      a = holdEveryPageShown();
      b = holdEveryPageShown();
    });
    expect(result.current).toBe(true);
    act(() => {
      a();
      a();
    });
    expect(result.current).toBe(true);
    act(() => b());
    expect(result.current).toBe(false);
  });
});

describe('whenPagesShown', () => {
  it('resolves at once when every page is drawn', async () => {
    drawCanvas(everyPageView(stacked));
    await expect(whenPagesShown(['s0', 's4'])).resolves.toBeUndefined();
  });

  it('waits for the canvas to draw the pages', async () => {
    vi.useFakeTimers();
    drawCanvas(stacked);
    let done = false;
    void whenPagesShown(['s0', 's3']).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(100);
    expect(done).toBe(false);
    drawCanvas(everyPageView(stacked));
    await vi.advanceTimersByTimeAsync(20);
    expect(done).toBe(true);
  });

  it('counts only a page on the canvas, and gives up after the wait', async () => {
    vi.useFakeTimers();
    document.body.innerHTML = '<aside><div data-page-id="s3"></div></aside>';
    let done = false;
    void whenPagesShown(['s3']).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(GIF_PAGES_SHOWN_WAIT_MS - 50);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(100);
    expect(done).toBe(true);
  });
});
