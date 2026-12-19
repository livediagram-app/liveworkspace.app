// @vitest-environment jsdom

// docs/specs/020-import-export/pdf-import.md: Import's PDF route. PDF import itself is faked; the hook's own part is
// real: the lock, the tab's kind or the switch handed in, the refusal in words, the one-step replace, the closing note
// and the telemetry.
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { newSlidePage, type Tab } from '@livedocuments/document';
import { useTabImport } from './useTabImport';

const track = vi.hoisted(() => vi.fn());
vi.mock('@/lib/telemetry', () => ({ track }));
const importPdfFile = vi.hoisted(() =>
  vi.fn<(file: Blob, deps: { createSession: () => Promise<unknown> }) => Promise<unknown>>(),
);
vi.mock('@/lib/pdf-import', async (orig) => ({
  ...(await orig<typeof import('@/lib/pdf-import')>()),
  importPdfFile,
}));
const createSession = vi.hoisted(() => vi.fn(() => ({ store: vi.fn() })));
vi.mock('@/lib/import-images/browser', () => ({ createBrowserImportImageSession: createSession }));
vi.mock('@/lib/offline/offline-store', () => ({
  isOfflineIdSync: (id: string) => id === 'offline',
}));

afterEach(() => vi.clearAllMocks());

const imported: Tab = { id: 'new', name: 'Deck', elements: [], pages: [newSlidePage('p1')] };

function setup(tab: Partial<Tab>, documentId: string | null = 'doc') {
  const tabs: Tab[] = [{ id: 't1', name: 'Brief', elements: [], ...tab }];
  const commitTabs = vi.fn();
  const onSlidesImported = vi.fn();
  const { result } = renderHook(() =>
    useTabImport({
      tabs,
      activeId: 't1',
      commitTabs,
      setSelectedId: vi.fn(),
      setEditingId: vi.fn(),
      setFormatSourceId: vi.fn(),
      setImportError: vi.fn(),
      requestFit: vi.fn(),
      ownerId: 'owner',
      documentId,
      onSlidesImported,
    }),
  );
  const run = (options = {}) =>
    act(() =>
      result.current.importFileIntoActiveTab('pdf', new File(['%PDF-'], 'b.pdf'), vi.fn(), options),
    );
  return { run, commitTabs, onSlidesImported };
}

describe('importFileIntoActiveTab, PDF', () => {
  it('lets an empty tab follow the switch, replaces it in one step and gives the closing note', async () => {
    importPdfFile.mockResolvedValue({
      ok: true,
      tab: imported,
      summary: '3 pages imported as pictures.',
      failures: [],
    });
    const { run, commitTabs, onSlidesImported } = setup({});
    expect(await run({ pdfKind: 'slide' })).toEqual({
      status: 'done',
      summary: '3 pages imported as pictures.',
    });
    const deps = importPdfFile.mock.calls[0]![1];
    expect(deps).toMatchObject({
      tabName: 'Brief',
      offline: false,
      kind: 'slide',
      fixedKind: null,
    });
    await deps.createSession();
    expect(createSession).toHaveBeenCalledWith({
      ownerId: 'owner',
      documentId: 'doc',
      offline: false,
    });
    expect(commitTabs).toHaveBeenCalledOnce();
    // No slide notes came back (an article, or pages with no text): the Slide Deck is not touched.
    expect(onSlidesImported).not.toHaveBeenCalled();
    expect(track).toHaveBeenCalledWith('Tab', 'Imported', 'PDF');
  });

  it('hands each slide’s notes, its page’s whole text, to the Slide Deck', async () => {
    const slides = [{ pageId: 'p1', notes: 'Q3 review\nRevenue grew' }];
    importPdfFile.mockResolvedValue({
      ok: true,
      tab: imported,
      slides,
      summary: 's',
      failures: [],
    });
    const { run, onSlidesImported } = setup({});
    await run();
    expect(onSlidesImported).toHaveBeenCalledWith('t1', slides);
  });

  it('keeps a slide deck’s kind, matches the PDF by default, embeds offline, and passes the report on', async () => {
    const failures = [{ title: 'Pages', message: '1 page couldn’t be saved.' }];
    importPdfFile.mockResolvedValue({ ok: true, tab: imported, summary: 's', failures });
    const { run } = setup({ pages: [newSlidePage('s')] }, 'offline');
    expect(await run()).toEqual({ status: 'done', summary: 's', failures });
    expect(importPdfFile.mock.calls[0]![1]).toMatchObject({
      kind: 'auto',
      fixedKind: 'slide',
      offline: true,
    });
  });

  it('gives a refusal in words and changes nothing', async () => {
    importPdfFile.mockResolvedValue({ ok: false, failure: 'too-many-pages', count: 140 });
    const { run, commitTabs } = setup({});
    expect(await run()).toEqual({
      status: 'error',
      error: 'This PDF has 140 pages; a tab holds at most 100. Split it into smaller files.',
    });
    expect(commitTabs).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
  });

  it('imports nothing onto a locked tab', async () => {
    const { run } = setup({ locked: true });
    expect(await run()).toEqual({
      status: 'error',
      error: 'This tab is locked. Unlock it before importing.',
    });
    expect(importPdfFile).not.toHaveBeenCalled();
  });

  it('makes no kind of an infographic tab’s own (it offers no PDF)', async () => {
    importPdfFile.mockResolvedValue({ ok: false, failure: 'not-a-pdf' });
    const { run } = setup(
      { pages: [{ id: 'i', orientation: 'portrait', kind: 'infographic' }] },
      null,
    );
    await run();
    expect(importPdfFile.mock.calls[0]![1]).toMatchObject({ fixedKind: null, offline: false });
  });
});
