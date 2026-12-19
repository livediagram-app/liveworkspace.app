// docs/specs/020-import-export/pdf-import.md: the whole import with PDF.js faked (the blueprint's "importPdfFile").
import { describe, expect, it, vi } from 'vitest';
import { pagesOf, pageKindOf, type ImageElement } from '@livedocuments/document';
import type { ImportImageOutcome, ImportImageSession } from '../import-images';
import { PdfImportError } from './errors';
import { importPdfFile, looksLikePdf, type PdfImportStage } from './index';
import type { PdfSource, PdfSourcePage } from './pdfjs';

vi.mock('@livedocuments/api-schema', async (orig) => ({
  ...(await orig<typeof import('@livedocuments/api-schema')>()),
  MAX_TAB_BYTES: 20_000,
}));

const openPdf = vi.hoisted(() => vi.fn());
vi.mock('./pdfjs', () => ({ openPdf }));

const PDF = new TextEncoder().encode('%PDF-1.7\n...');
const pdfFile = (bytes: Uint8Array = PDF) => new Blob([bytes as BlobPart]);

type FakePage = { widthPt: number; heightPt: number; text?: string; fails?: 'render' | 'open' };

function fakeSource(pages: FakePage[], numPages = pages.length) {
  const released: number[] = [];
  const destroy = vi.fn(async () => {});
  const source: PdfSource = {
    numPages,
    destroy,
    page: async (n) => {
      const p = pages[n - 1]!;
      if (p.fails === 'open') throw new Error('bad page');
      const page: PdfSourcePage = {
        widthPt: p.widthPt,
        heightPt: p.heightPt,
        text: async () => p.text ?? '',
        render: async (w, h) => {
          if (p.fails === 'render') throw new Error('draw failed');
          return new Blob([`${w}x${h}`], { type: 'image/webp' });
        },
        release: () => released.push(n),
      };
      return page;
    },
  };
  return { source, released, destroy };
}

function fakeSession(outcome: (n: number) => ImportImageOutcome = () => okOutcome()) {
  let inFlight = 0;
  let most = 0;
  let calls = 0;
  const session: ImportImageSession = {
    store: async () => {
      const n = ++calls;
      inFlight += 1;
      most = Math.max(most, inFlight);
      await new Promise((r) => setTimeout(r, 2));
      inFlight -= 1;
      return outcome(n);
    },
  };
  return { session, most: () => most, calls: () => calls };
}
const okOutcome = (): ImportImageOutcome => ({
  ok: true,
  imageId: 'img',
  width: 2048,
  height: 1152,
  kind: 'uploaded',
});

const deps = (source: PdfSource, session: ImportImageSession, extra = {}) => ({
  tabName: 'Brief',
  offline: false,
  kind: 'auto' as const,
  fixedKind: null,
  createSession: async () => session,
  open: async () => source,
  ...extra,
});

const WIDE = { widthPt: 960, heightPt: 540 };
const A4 = { widthPt: 595, heightPt: 842 };

describe('looksLikePdf', () => {
  it('finds %PDF- near the start, allowing leading junk', () => {
    expect(looksLikePdf(PDF)).toBe(true);
    expect(looksLikePdf(new TextEncoder().encode(`junk\n%PDF-1.4`))).toBe(true);
    expect(looksLikePdf(new TextEncoder().encode('PK\u0003\u0004 a zip'))).toBe(false);
    expect(looksLikePdf(new Uint8Array(0))).toBe(false);
    const late = new Uint8Array(2000);
    late.set(PDF, 1500);
    expect(looksLikePdf(late)).toBe(false);
  });
});

describe('importPdfFile', () => {
  it('makes a slide page per page of a landscape PDF, with each page’s text as its alt, and a closing note', async () => {
    const { source, released, destroy } = fakeSource([
      { ...WIDE, text: 'Q3 review\nRevenue' },
      { ...WIDE, text: '' },
      WIDE,
    ]);
    const { session } = fakeSession();
    const stages: PdfImportStage[] = [];
    const result = await importPdfFile(
      pdfFile(),
      deps(source, session, { onStage: (s: PdfImportStage) => stages.push(s) }),
    );
    if (!result.ok) throw new Error(result.failure);
    expect(pagesOf(result.tab).map(pageKindOf)).toEqual(['slide', 'slide', 'slide']);
    const imgs = result.tab.elements as ImageElement[];
    expect(imgs.map((i) => i.alt)).toEqual(['Q3 review Revenue', undefined, undefined]);
    // Each slide's speaker notes are its page's whole text, its lines kept; a page with none has no notes.
    expect(result.slides).toEqual([
      { pageId: pagesOf(result.tab)[0]!.id, notes: 'Q3 review\nRevenue' },
    ]);
    expect(result.summary).toBe('3 pages imported as pictures.');
    expect(result.failures).toEqual([]);
    expect(stages[0]).toEqual({ stage: 'reading' });
    expect(stages[1]).toEqual({ stage: 'pages', done: 0, total: 3 });
    expect(stages.at(-1)).toEqual({ stage: 'pages', done: 3, total: 3 });
    expect(released).toEqual([1, 2, 3]);
    expect(destroy).toHaveBeenCalledOnce();
  });

  it('makes article pages of a portrait PDF, and slides when the switch says so', async () => {
    const run = async (extra: object) => {
      const { source } = fakeSource([A4, WIDE]);
      const result = await importPdfFile(pdfFile(), deps(source, fakeSession().session, extra));
      if (!result.ok) throw new Error(result.failure);
      return pagesOf(result.tab).map(pageKindOf);
    };
    expect(await run({})).toEqual(['article', 'article']);
    expect(await run({ kind: 'slide' })).toEqual(['slide', 'slide']);
    // A slide deck keeps its kind, whatever the switch.
    expect(await run({ kind: 'article', fixedKind: 'slide' })).toEqual(['slide', 'slide']);
  });

  it('gives an article no speaker notes, and shares the notes budget across a long deck', async () => {
    const article = await importPdfFile(
      pdfFile(),
      deps(fakeSource([{ ...A4, text: 'Words' }]).source, fakeSession().session),
    );
    if (!article.ok) throw new Error(article.failure);
    expect(article.slides).toBeUndefined();

    const long = Array.from({ length: 600 }, (_, i) => `w${i}`).join(' ');
    const pages = Array.from({ length: 40 }, () => ({ ...WIDE, text: long }));
    const deck = await importPdfFile(pdfFile(), {
      ...deps(fakeSource(pages).source, fakeSession().session),
      offline: true,
    });
    if (!deck.ok) throw new Error(deck.failure);
    expect(deck.slides).toHaveLength(40);
    for (const { notes } of deck.slides!) expect(notes.length).toBeLessThanOrEqual(1600);
    expect(deck.slides![0]!.notes.endsWith('…')).toBe(true);
  });

  it('draws one page at a time and stores at most three at once', async () => {
    const { source } = fakeSource(Array.from({ length: 40 }, () => WIDE));
    const store = fakeSession();
    const result = await importPdfFile(pdfFile(), deps(source, store.session));
    expect(result.ok).toBe(true);
    expect(store.calls()).toBe(40);
    expect(store.most()).toBeLessThanOrEqual(3);
  });

  it('refuses a file over 50 MB unread', async () => {
    const big = { size: 50 * 1024 * 1024 + 1, arrayBuffer: vi.fn() } as unknown as Blob;
    const open = vi.fn();
    expect(
      await importPdfFile(big, { ...deps(fakeSource([]).source, fakeSession().session), open }),
    ).toEqual({
      ok: false,
      failure: 'too-large',
    });
    expect(open).not.toHaveBeenCalled();
  });

  it('refuses a file that is not a PDF without loading PDF.js', async () => {
    const open = vi.fn();
    const result = await importPdfFile(pdfFile(new TextEncoder().encode('PK\u0003\u0004')), {
      ...deps(fakeSource([]).source, fakeSession().session),
      open,
    });
    expect(result).toEqual({ ok: false, failure: 'not-a-pdf' });
    expect(open).not.toHaveBeenCalled();
  });

  it('refuses a password-protected PDF', async () => {
    const result = await importPdfFile(pdfFile(), {
      ...deps(fakeSource([]).source, fakeSession().session),
      open: async () => {
        throw new PdfImportError('password');
      },
    });
    expect(result).toEqual({ ok: false, failure: 'password' });
  });

  it('refuses a PDF of more than 100 pages before drawing any, naming the count', async () => {
    const { source, destroy } = fakeSource([], 101);
    const createSession = vi.fn();
    const result = await importPdfFile(pdfFile(), {
      ...deps(source, fakeSession().session),
      createSession,
    });
    expect(result).toEqual({ ok: false, failure: 'too-many-pages', count: 101 });
    expect(createSession).not.toHaveBeenCalled();
    expect(destroy).toHaveBeenCalledOnce();
  });

  it('refuses a PDF with no pages, and any other reading error, as not a PDF', async () => {
    const empty = await importPdfFile(
      pdfFile(),
      deps(fakeSource([], 0).source, fakeSession().session),
    );
    expect(empty).toEqual({ ok: false, failure: 'not-a-pdf' });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const broken = await importPdfFile(pdfFile(), {
      ...deps(fakeSource([]).source, fakeSession().session),
      open: async () => {
        throw new TypeError('boom');
      },
    });
    expect(broken).toEqual({ ok: false, failure: 'not-a-pdf' });
    warn.mockRestore();
  });

  it('leaves a page that will not open or draw as a placeholder, sized like the first page that opened', async () => {
    const { source } = fakeSource([{ ...WIDE, fails: 'open' }, WIDE, { ...WIDE, fails: 'render' }]);
    const store = fakeSession();
    const result = await importPdfFile(pdfFile(), deps(source, store.session));
    if (!result.ok) throw new Error(result.failure);
    expect(store.calls()).toBe(1);
    expect((result.tab.elements as ImageElement[]).map((i) => i.imageId)).toEqual([
      null,
      'img',
      null,
    ]);
    expect(pagesOf(result.tab).map(pageKindOf)).toEqual(['slide', 'slide', 'slide']);
    expect(result.failures).toEqual([
      expect.objectContaining({ message: expect.stringContaining("2 pages couldn't be saved") }),
    ]);
  });

  it('falls back to an A4 page when no page opens', async () => {
    const { source } = fakeSource([{ ...A4, fails: 'open' }]);
    const result = await importPdfFile(pdfFile(), deps(source, fakeSession().session));
    if (!result.ok) throw new Error(result.failure);
    expect(pagesOf(result.tab).map(pageKindOf)).toEqual(['article']);
  });

  it('counts a store that throws as a failed upload', async () => {
    const { source } = fakeSource([WIDE]);
    const session: ImportImageSession = { store: () => Promise.reject(new Error('offline')) };
    const result = await importPdfFile(pdfFile(), deps(source, session));
    if (!result.ok) throw new Error(result.failure);
    expect(result.failures[0]!.message).toContain('the upload failed');
  });

  it('refuses a result larger than a tab may be saved, unless the document is offline', async () => {
    const long = 'word '.repeat(60);
    const pages = Array.from({ length: 100 }, () => ({ ...WIDE, text: long }));
    const cloud = await importPdfFile(
      pdfFile(),
      deps(fakeSource(pages).source, fakeSession().session),
    );
    expect(cloud).toEqual({ ok: false, failure: 'too-large-for-tab' });
    const offline = await importPdfFile(
      pdfFile(),
      deps(fakeSource(pages).source, fakeSession().session, { offline: true }),
    );
    expect(offline.ok).toBe(true);
  });

  it('opens with PDF.js by default, and survives a document that will not close', async () => {
    const { source } = fakeSource([WIDE]);
    openPdf.mockResolvedValueOnce({ ...source, destroy: () => Promise.reject(new Error('gone')) });
    const { open: _open, ...rest } = deps(source, fakeSession().session);
    void _open;
    const result = await importPdfFile(pdfFile(), rest);
    expect(openPdf).toHaveBeenCalledOnce();
    expect(result.ok).toBe(true);
  });
});
