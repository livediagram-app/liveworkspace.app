// Exporting what a Bulk Create run made (docs/specs/007-editor/bulk-create.md "After a run"): the made pages, still
// on the tab, as one PDF or a zip of PNGs, through the Export dialog's own export of pages.
import { layOutPages, pagesOf, tabWindowNames, type Tab } from '@livedesign/design';
import { ensureIconCatalogs } from '@liveworkspace/workbench/lib/icon-registry';
import { downloadBlob, loadTabImages } from '@/lib/export-tab';
import { exportPages, tabExportBaseName } from '@/lib/export-pages';
import { track } from '@/lib/telemetry';

type ImageContext = Parameters<typeof loadTabImages>[1];

export type BulkExportFormat = 'pdf' | 'png';

/** Downloads the made pages still on the tab; false when none is left. */
export async function exportBulkPages({
  format,
  tab,
  tabs,
  madeIds,
  imageContext,
  designName,
}: {
  format: BulkExportFormat;
  tab: Tab;
  tabs: readonly Tab[];
  madeIds: ReadonlySet<string>;
  imageContext: ImageContext | null | undefined;
  designName: string;
}): Promise<boolean> {
  const pages = layOutPages(pagesOf(tab)).filter((p) => madeIds.has(p.id));
  if (pages.length === 0) return false;
  await ensureIconCatalogs();
  const images = imageContext ? await loadTabImages(tab, imageContext) : undefined;
  const { blob, ext } = await exportPages({
    tab,
    pages,
    page: pages[0]!,
    scope: 'all',
    format,
    opts: { pattern: true, hiddenLayers: false, images, resolveTabWindow: tabWindowNames(tabs) },
  });
  downloadBlob(blob, `${tabExportBaseName(designName, tab.name, false)} - Bulk Create.${ext}`);
  track('Document', 'Exported', format === 'pdf' ? 'PagesPDFPages' : 'PagesPNGPages');
  return true;
}
