// @vitest-environment jsdom
// A site's Export (docs/specs/020-import-export/site-export.md): which size and pages each download is asked for, the
// file's name, the preview and what it says while it draws, and when drawing fails.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Tab } from '@livesites/design';
import type { Site } from '@livesites/design/site';
import { blankSite } from '@livesites/templates/site';
import { resetSiteEditorForTests, setSiteEditor } from '@/components/site/site-editor-store';

type Exported = { blob: Blob; ext: string };
type Asked = {
  pages: Site['pages'];
  format: string;
  breakpoint: string;
  onPage: (index: number, count: number) => void;
};
const exportSitePages = vi.fn<(ask: Asked) => Promise<Exported>>();
const previewSitePage = vi.fn<(site: Site, pageId: string, ask: object) => Promise<string>>();
const downloadBlob = vi.fn<(blob: Blob, name: string) => void>();
const track = vi.fn<(...words: string[]) => void>();
vi.mock('@/lib/site-export', async (orig) => ({
  ...(await orig<object>()),
  siteExportAssets: () => ({}),
  exportSitePages: (ask: Asked) => exportSitePages(ask),
  previewSitePage: (s: Site, id: string, ask: object) => previewSitePage(s, id, ask),
}));
vi.mock('@/lib/export-tab', async (orig) => ({
  ...(await orig<object>()),
  downloadBlob: (blob: Blob, name: string) => downloadBlob(blob, name),
}));
vi.mock('@/lib/telemetry', () => ({ track: (...words: string[]) => track(...words) }));
vi.mock('@/components/site/connected/useConnectedReads', () => {
  const none = {};
  return { useConnectedReads: () => none };
});

const { SiteExportDialog } = await import('./SiteExportDialog');

const base = blankSite('Shop');
const site = {
  ...base,
  pages: [base.pages[0]!, { id: 'about', route: '/about', title: 'About' }],
};
const tab = { id: 't', name: 'Site', elements: [], site } as unknown as Tab;
const onClose = vi.fn();
const revoke = vi.fn();
const open = () =>
  render(<SiteExportDialog tab={tab} site={site} siteName="My Shop" onClose={onClose} />);
const pick = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  resetSiteEditorForTests();
  vi.clearAllMocks();
  previewSitePage.mockResolvedValue('blob:preview');
  exportSitePages.mockResolvedValue({ blob: new Blob(['x']), ext: 'pdf' });
  vi.stubGlobal('URL', Object.assign(URL, { revokeObjectURL: revoke }));
});
afterEach(cleanup);

describe('exporting a site’s pages', () => {
  it('downloads every page as one PDF at the chosen size, then closes', async () => {
    open();
    pick(/^PDF/);
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Size' })).getByRole('button', { name: 'Phone' }),
    );
    pick(/^Download PDF/);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(exportSitePages.mock.calls[0]![0]).toMatchObject({
      pages: site.pages,
      format: 'pdf',
      breakpoint: 'phone',
    });
    expect(downloadBlob.mock.calls[0]![1]).toBe('My Shop - Site.pdf');
    expect(track).toHaveBeenCalledWith('Document', 'Exported', 'SitePDFPages');
  });

  it('downloads the one page chosen, named after it', async () => {
    exportSitePages.mockResolvedValue({ blob: new Blob(['x']), ext: 'png' });
    open();
    pick(/^PNG/);
    pick(/^One Page/);
    fireEvent.change(screen.getByRole('combobox', { name: 'Page to export' }), {
      target: { value: 'about' },
    });
    pick(/^Download PNG/);
    await waitFor(() => expect(downloadBlob).toHaveBeenCalled());
    expect(exportSitePages.mock.calls[0]![0].pages).toEqual([site.pages[1]]);
    expect(downloadBlob.mock.calls[0]![1]).toMatch(/^My Shop - .*About.*\.png$/);
    expect(track).toHaveBeenCalledWith('Document', 'Exported', 'SitePNG');
  });

  it('opens on the page the canvas shows', async () => {
    setSiteEditor({ pageId: 'about' });
    open();
    pick(/^PDF/);
    await waitFor(() => expect(previewSitePage).toHaveBeenCalled());
    expect(previewSitePage.mock.calls[0]![1]).toBe('about');
  });

  it('says which page it is drawing, and takes no second press meanwhile', async () => {
    let finish = (_: Exported) => {};
    exportSitePages.mockImplementation(({ onPage }) => {
      onPage(1, 2);
      return new Promise((r) => (finish = r));
    });
    open();
    pick(/^PDF/);
    pick(/^Download PDF/);
    fireEvent.click(await screen.findByRole('button', { name: /Drawing Page 2 of 2/ }));
    expect(exportSitePages).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /All Formats/ }).hasAttribute('disabled')).toBe(true);
    finish({ blob: new Blob(['x']), ext: 'pdf' });
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('stays open and says why when the export fails', async () => {
    exportSitePages.mockRejectedValueOnce(new Error('A picture would not load.'));
    open();
    pick(/^PDF/);
    pick(/^Download PDF/);
    expect((await screen.findByRole('alert')).textContent).toContain('A picture would not load.');
    expect(onClose).not.toHaveBeenCalled();
    expect(downloadBlob).not.toHaveBeenCalled();
    // Back to the formats and in again: the old failure is gone.
    pick(/All Formats/);
    pick(/^PDF/);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('the preview', () => {
  it('shows the page as it will download, giving each picture back when the next replaces it', async () => {
    previewSitePage.mockResolvedValueOnce('blob:one').mockResolvedValueOnce('blob:two');
    const view = open();
    pick(/^PDF/);
    expect((await screen.findByTestId('export-preview')).getAttribute('src')).toBe('blob:one');
    fireEvent.click(screen.getByRole('button', { name: 'Tablet' }));
    await waitFor(() =>
      expect(screen.getByTestId('export-preview').getAttribute('src')).toBe('blob:two'),
    );
    expect(screen.getByTestId('export-preview').getAttribute('alt')).toContain('Tablet width');
    expect(revoke).toHaveBeenCalledWith('blob:one');
    view.unmount();
    expect(revoke).toHaveBeenCalledWith('blob:two');
  });

  it('says so when it cannot be drawn', async () => {
    previewSitePage.mockRejectedValue(new Error('no'));
    open();
    pick(/^PNG/);
    expect(await screen.findByText("The preview couldn't be drawn.")).toBeTruthy();
  });
});

describe('JSON', () => {
  it('downloads the site as a livesites file', async () => {
    open();
    pick(/^JSON/);
    fireEvent.click(await screen.findByRole('button', { name: /Download \.json/ }));
    const [blob, name] = downloadBlob.mock.calls[0]!;
    expect(name).toBe('My Shop - Site.livesites-tab.json');
    expect(blob.type).toBe('application/json');
    expect(track).toHaveBeenCalledWith('Document', 'Exported', 'JSON');
  });
});
