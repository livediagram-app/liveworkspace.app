// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ONE_PIXEL_PNG, everyBlockArticle } from './test-tabs';

// docs/specs/020-import-export/office-export.md "Errors": the one entry the dialog calls, with the canvas renderer
// stood in for (its pictures are the image export's, tested there).

const toBlob = vi.fn((done: (b: Blob | null) => void) =>
  done(new Blob([ONE_PIXEL_PNG as BlobPart])),
);
vi.mock('../export-tab', () => ({
  renderTabToCanvas: vi.fn(async () => ({ toBlob })),
}));
vi.mock('@liveworkspace/workbench/lib/export-fonts', () => ({
  embeddedFontFaceCss: vi.fn(async () => ''),
}));

const { renderTabToCanvas } = await import('../export-tab');
const { exportOfficeFile, OFFICE_EXPORT_MESSAGES } = await import('./index');

afterEach(() => vi.clearAllMocks());

describe('exportOfficeFile', () => {
  it('makes a Word document in the theme’s accent', async () => {
    const { tab, pages } = everyBlockArticle();
    const result = await exportOfficeFile({ format: 'docx', tab, pages, title: 'Article' });
    if (!result.ok) throw new Error('not made');
    expect(result.blob.type).toBe(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    );
    expect(vi.mocked(renderTabToCanvas)).toHaveBeenCalledTimes(2);
  });

  it('names a tab with no pages left', async () => {
    const { tab } = everyBlockArticle();
    expect(await exportOfficeFile({ format: 'docx', tab, pages: [], title: 'D' })).toEqual({
      ok: false,
      failure: 'gone',
    });
    expect(OFFICE_EXPORT_MESSAGES.gone).toMatch(/nothing to export/);
  });

  it('names a browser that will not read its canvas back', async () => {
    toBlob.mockImplementationOnce((done) => done(null));
    const { tab, pages } = everyBlockArticle();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await exportOfficeFile({ format: 'docx', tab, pages, title: 'A' })).toEqual({
      ok: false,
      failure: 'draw',
    });
    toBlob.mockImplementationOnce(() => {
      throw new Error('tainted');
    });
    expect(await exportOfficeFile({ format: 'docx', tab, pages, title: 'A' })).toEqual({
      ok: false,
      failure: 'draw',
    });
    warn.mockRestore();
  });

  it('names anything else as a failure, and a cancel as neither', async () => {
    vi.mocked(renderTabToCanvas).mockRejectedValueOnce(new Error('boom'));
    const { tab, pages } = everyBlockArticle();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await exportOfficeFile({ format: 'docx', tab, pages, title: 'A' })).toEqual({
      ok: false,
      failure: 'failed',
    });
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
    const controller = new AbortController();
    controller.abort();
    expect(
      await exportOfficeFile(
        { format: 'docx', tab, pages, title: 'A' },
        { signal: controller.signal },
      ),
    ).toEqual({
      ok: false,
      cancelled: true,
    });
  });
});
