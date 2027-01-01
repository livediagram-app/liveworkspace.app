import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeClient, fileOf, openViewer, windowOf } from '../test/kit';
import { PdfFailed, type OpenPdf, type PdfDoc, type PdfLink } from './doc';

// liveworkspace/docs/specs/006-media/file-viewer.md "How each file opens", "Find", over a document of our own: PDF.js is
// pdfjs.test.ts's.

const openPdf = vi.hoisted(() => vi.fn<OpenPdf>());
vi.mock('./pdfjs', () => ({ openPdf }));

const A4 = { width: 595, height: 842 };
type Made = PdfDoc & {
  drawn: number[];
  released: number[];
  destroyed: boolean;
  failing: Set<number>;
};

function makeDoc(pages: number, textOf = (n: number) => `Page ${n} words`, links: PdfLink[] = []) {
  const doc: Made = {
    pages,
    drawn: [],
    released: [],
    destroyed: false,
    failing: new Set(),
    text: async (n) => [{ str: textOf(n), ends: true }],
    page: async (n) => {
      if (doc.failing.has(n)) throw new PdfFailed('gone', 404);
      return {
        size: A4,
        draw: async (canvas, scale) => {
          canvas.width = Math.round(A4.width * scale);
          doc.drawn.push(n);
        },
        writeText: async (into) => {
          const span = document.createElement('span');
          span.textContent = textOf(n);
          into.append(span);
          return [span];
        },
        links: async () => (n === 1 ? links : []),
        release: () => void doc.released.push(n),
      };
    },
    destroy: () => {
      doc.destroyed = true;
    },
  };
  return doc;
}

const FILE = fileOf('pdf', 'Contract.pdf', { group: 'pdf' });
const open = (doc: PdfDoc, more: Parameters<typeof openViewer>[1] = {}) => {
  openPdf.mockImplementation(async () => doc);
  return openViewer('pdf', { files: [FILE], ...more });
};
const pageField = (of: number) => screen.findByRole('textbox', { name: `Page, of ${of}` });
const stage = () => document.querySelector<HTMLElement>('[data-pdf-pages]')!;
const goTo = async (n: number, of: number) => {
  const field = await pageField(of);
  fireEvent.change(field, { target: { value: String(n) } });
  fireEvent.keyDown(field, { key: 'Enter' });
};
const inPage = () =>
  [...document.querySelectorAll<HTMLElement>('[data-page]')].map((el) => Number(el.dataset.page));

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1268);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(840);
});
afterEach(() => {
  openPdf.mockReset();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('opening a PDF', () => {
  it('shows how far it is, then its pages', async () => {
    let finish = (_: PdfDoc) => {};
    openPdf.mockImplementation(({ onProgress }) => {
      onProgress?.(1_024, 2_048);
      return new Promise<PdfDoc>((resolve) => {
        finish = resolve;
      });
    });
    const { client } = openViewer('pdf', { files: [FILE] });
    const bar = await screen.findByRole('progressbar');
    await waitFor(() => expect(bar.getAttribute('aria-valuenow')).toBe('50'));
    expect(screen.getByRole('button', { name: 'Find' })).toHaveProperty('disabled', true);
    await act(async () => finish(makeDoc(3)));
    expect(await screen.findByRole('group', { name: 'Page 1 of 3' })).toBeTruthy();
    expect(openPdf).toHaveBeenCalledTimes(1);
    expect(client.address).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['locked', 'This PDF Has a Password'],
    ['broken', 'This PDF Can’t Be Shown'],
    ['offline', 'This File Didn’t Open'],
  ] as const)('says a %s one is so', async (why, title) => {
    openPdf.mockRejectedValue(new PdfFailed(why));
    openViewer('pdf', { files: [FILE] });
    expect(await screen.findByRole('heading', { name: title })).toBeTruthy();
    expect(screen.queryByLabelText(/password/i, { selector: 'input' })).toBeNull();
  });

  it('tries a fresh address when the one it had has run out', async () => {
    openPdf.mockRejectedValueOnce(new PdfFailed('gone', 404)).mockResolvedValue(makeDoc(2));
    const client = fakeClient();
    openViewer('pdf', { files: [FILE], client });
    await pageField(2);
    expect(client.address).toHaveBeenLastCalledWith('pdf', null, true);
    expect(openPdf.mock.calls[1]![0].source).toEqual({ url: '/bytes/pdf/2' });
  });

  it('can’t show one whose first page can’t be read', async () => {
    const doc = makeDoc(2);
    doc.failing.add(1);
    open(doc);
    expect(await screen.findByRole('heading', { name: 'This PDF Can’t Be Shown' })).toBeTruthy();
  });

  it('lets go of the document as it closes', async () => {
    const doc = makeDoc(2);
    const { unmount } = open(doc);
    await pageField(2);
    unmount();
    expect(doc.destroyed).toBe(true);
  });
});

describe('a PDF’s pages', () => {
  it('draws only those near the screen of 500, and lets go of those that leave', async () => {
    const doc = makeDoc(500);
    open(doc);
    await pageField(500);
    await waitFor(() => expect(doc.drawn).toContain(1));
    expect(inPage().length).toBeLessThan(6);
    expect(screen.getAllByRole('button', { name: /^Go to Page/ }).length).toBeLessThan(20);
    await goTo(400, 500);
    expect(await screen.findByRole('group', { name: 'Page 400 of 500' })).toBeTruthy();
    expect(inPage()).not.toContain(1);
    await waitFor(() => expect(doc.released).toContain(1));
    await waitFor(() => expect(doc.drawn).toContain(400));
    expect(doc.drawn.length).toBeLessThan(60);
  });

  it('goes to a page typed, held to the ones there are, and steps', async () => {
    open(makeDoc(9));
    await goTo(99, 9);
    expect(await pageField(9)).toHaveProperty('value', '9');
    expect(screen.getByRole('button', { name: 'Next Page' })).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByRole('button', { name: 'Previous Page' }));
    await waitFor(async () => expect(await pageField(9)).toHaveProperty('value', '8'));
    const field = await pageField(9);
    fireEvent.change(field, { target: { value: 'x' } });
    fireEvent.blur(field);
    await waitFor(() => expect(field).toHaveProperty('value', '8'));
    fireEvent.click(screen.getByRole('button', { name: 'Go to Page 2' }));
    await waitFor(() => expect(field).toHaveProperty('value', '2'));
    fireEvent.keyDown(document, { key: 'Home' });
    await waitFor(() => expect(field).toHaveProperty('value', '1'));
    fireEvent.keyDown(document, { key: 'End' });
    await waitFor(() => expect(field).toHaveProperty('value', '9'));
  });

  it('zooms by its buttons and keys, keeping the page, and back to fit', async () => {
    open(makeDoc(9));
    await goTo(5, 9);
    const percent = () => screen.getByRole('button', { name: /^Fit to Screen/ }).textContent;
    expect(percent()).toBe('125%');
    fireEvent.click(screen.getByRole('button', { name: 'Zoom In' }));
    await waitFor(() => expect(percent()).toBe('150%'));
    fireEvent.keyDown(document, { key: '+' });
    await waitFor(() => expect(percent()).toBe('175%'));
    expect(await pageField(9)).toHaveProperty('value', '5');
    fireEvent.keyDown(document, { key: '-' });
    await waitFor(() => expect(percent()).toBe('150%'));
    fireEvent.keyDown(document, { key: '0' });
    await waitFor(() => expect(percent()).toBe('125%'));
    fireEvent.click(screen.getByRole('button', { name: 'Zoom Out' }));
    await waitFor(() => expect(percent()).toBe('110%'));
    fireEvent.click(screen.getByRole('button', { name: /^Fit to Screen/ }));
    await waitFor(() => expect(percent()).toBe('125%'));
  });

  it('zooms with a pinch, a double-tap and a wheel with Control held', async () => {
    open(makeDoc(3));
    await pageField(3);
    const percent = () =>
      Number.parseInt(screen.getByRole('button', { name: /^Fit to Screen/ }).textContent, 10);
    const at = (x: number) => ({ clientX: x, clientY: 100 });
    fireEvent.touchStart(stage(), { touches: [at(100), at(200)] });
    fireEvent.touchMove(stage(), { touches: [at(50), at(250)] });
    fireEvent.touchEnd(stage(), { touches: [], changedTouches: [at(50)] });
    await waitFor(() => expect(percent()).toBe(250));
    const tap = () => {
      fireEvent.touchStart(stage(), { touches: [at(90)] });
      fireEvent.touchEnd(stage(), { touches: [], changedTouches: [at(90)] });
    };
    tap();
    tap();
    await waitFor(() => expect(percent()).toBe(125));
    fireEvent.wheel(stage(), { deltaY: -50, ctrlKey: true });
    await waitFor(() => expect(percent()).toBe(206));
    fireEvent.wheel(stage(), { deltaY: -50 });
    expect(percent()).toBe(206);
  });

  it('opens links out in a new tab with no opener, and links within the file at their page', async () => {
    const place = { left: 0, top: 0, width: 0.1, height: 0.1 };
    open(
      makeDoc(9, undefined, [
        { ...place, href: 'https://example.com/' },
        { ...place, page: 7 },
      ]),
    );
    const link = await screen.findByRole('link', { name: 'https://example.com/' });
    expect([link.getAttribute('target'), link.getAttribute('rel')]).toEqual([
      '_blank',
      'noopener noreferrer',
    ]);
    const page = screen.getByRole('group', { name: 'Page 1 of 9' });
    fireEvent.click(within(page).getByRole('button', { name: 'Go to Page 7' }));
    await waitFor(async () => expect(await pageField(9)).toHaveProperty('value', '7'));
  });

  it('scrolls with the keys', async () => {
    open(makeDoc(9));
    await pageField(9);
    const scrollBy = vi.fn<(to?: ScrollToOptions | number) => void>();
    stage().scrollBy = scrollBy;
    for (const key of ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp'])
      fireEvent.keyDown(document, { key });
    expect(scrollBy.mock.calls.map(([to]) => (to as ScrollToOptions).top)).toEqual([
      60, -60, 780, -780,
    ]);
  });

  it('opens it again at a fresh address when a page can’t be read, where it was', async () => {
    const first = makeDoc(9);
    first.failing.add(6);
    const { client } = open(first);
    await pageField(9);
    const second = makeDoc(9);
    openPdf.mockImplementation(async () => second);
    await goTo(6, 9);
    await waitFor(() => expect(second.drawn).toContain(6));
    expect(first.destroyed).toBe(true);
    expect(client.address).toHaveBeenLastCalledWith('pdf', null, true);
    expect(await pageField(9)).toHaveProperty('value', '6');
  });

  it('says so in the place of a page that still can’t be', async () => {
    open(makeDoc(9));
    openPdf.mockImplementation(async () => {
      const doc = makeDoc(9);
      doc.failing.add(6);
      return doc;
    });
    await pageField(9);
    await goTo(6, 9);
    expect(await screen.findByText('This page can’t be shown.')).toBeTruthy();
    expect(openPdf).toHaveBeenCalledTimes(2);
  });
});

describe('Find in a PDF', () => {
  it('counts every match, marks them, and starts from the page shown', async () => {
    open(makeDoc(9, (n) => (n % 3 === 0 ? 'The Retention, a retention' : 'nothing')));
    await goTo(5, 9);
    fireEvent.click(screen.getByRole('button', { name: 'Find' }));
    const field = await screen.findByRole('textbox', { name: 'Find in This PDF' });
    fireEvent.change(field, { target: { value: 'retention' } });
    expect((await screen.findAllByText('3 of 6')).length).toBeGreaterThan(0);
    await waitFor(() =>
      expect(
        [...document.querySelectorAll('[data-page="6"] mark')].map((m) => m.textContent),
      ).toEqual(['Retention', 'retention']),
    );
    fireEvent.keyDown(field, { key: 'Enter', shiftKey: true });
    await screen.findAllByText('2 of 6');
    fireEvent.keyDown(field, { key: 'Enter' });
    fireEvent.keyDown(field, { key: 'Enter' });
    await screen.findAllByText('4 of 6');
    fireEvent.keyDown(field, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('search')).toBeNull());
    await waitFor(() => expect(document.querySelectorAll('mark')).toHaveLength(0));
    // The page's own words are whole again.
    await waitFor(() =>
      expect(document.querySelector('[data-page="6"] [data-page-text]')!.textContent).toBe(
        'The Retention, a retention',
      ),
    );
  });

  it('goes round to the first when there is none after the page shown', async () => {
    open(makeDoc(9, (n) => (n === 1 ? 'word' : '')));
    await goTo(9, 9);
    fireEvent.keyDown(document, { key: 'f', metaKey: true });
    fireEvent.change(await screen.findByRole('textbox', { name: 'Find in This PDF' }), {
      target: { value: 'word' },
    });
    await screen.findAllByText('1 of 1');
    await waitFor(async () => expect(await pageField(9)).toHaveProperty('value', '1'));
    fireEvent.click(screen.getByRole('button', { name: 'Close Find' }));
    await waitFor(() => expect(screen.queryByRole('search')).toBeNull());
  });

  it('says there are none', async () => {
    open(makeDoc(2));
    await pageField(2);
    fireEvent.click(screen.getByRole('button', { name: 'Find' }));
    fireEvent.change(await screen.findByRole('textbox', { name: 'Find in This PDF' }), {
      target: { value: 'zzz' },
    });
    await screen.findAllByText('No matches');
    expect(screen.getByRole('button', { name: 'Next Match' })).toHaveProperty('disabled', true);
  });
});

describe('by width', () => {
  it('puts two pages side by side on a very wide window', async () => {
    windowOf(2560);
    open(makeDoc(9));
    await pageField(9);
    const [one, two] = [1, 2].map((n) => screen.getByRole('group', { name: `Page ${n} of 9` })) as [
      HTMLElement,
      HTMLElement,
    ];
    expect(one.style.top).toBe(two.style.top);
    fireEvent.click(screen.getByRole('button', { name: 'Next Page' }));
    await waitFor(async () => expect(await pageField(9)).toHaveProperty('value', '3'));
  });

  it('keeps a tablet’s thumbnails behind Pages, which Escape puts away', async () => {
    windowOf(834);
    const { onClose } = open(makeDoc(9));
    await pageField(9);
    expect(screen.queryByRole('navigation', { name: 'Pages' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Zoom In' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Pages' }));
    expect(await screen.findByRole('navigation', { name: 'Pages' })).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('navigation', { name: 'Pages' })).toBeNull());
    expect(onClose).not.toHaveBeenCalled();
  });

  it('has Pages, Find, Share and Download on a phone, and says the page over it', async () => {
    windowOf(390, true);
    open(makeDoc(9));
    expect(await screen.findByText('1 of 9')).toBeTruthy();
    const bar = screen.getByRole('group', { name: 'File actions' });
    await waitFor(() =>
      expect(
        within(bar)
          .getAllByRole('button')
          .map((b) => b.textContent),
      ).toEqual(['Pages', 'Find', 'Share', 'Download']),
    );
    fireEvent.click(within(bar).getByRole('button', { name: 'Pages' }));
    const sheet = await screen.findByRole('dialog', { name: 'Pages' });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Go to Page 4' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Pages' })).toBeNull());
    expect(await screen.findByText('4 of 9')).toBeTruthy();
    fireEvent.click(within(bar).getByRole('button', { name: 'Find' }));
    expect(await screen.findByRole('search')).toBeTruthy();
  });
});
