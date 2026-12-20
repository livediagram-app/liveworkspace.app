import { useCallback, useId, useMemo, useState } from 'react';
import {
  exportTabDialogFrame,
  useExportPreviewImages,
} from '@liveworkspace/workbench/components/dialogs/export-tab-dialog';
import { FormatIcon } from './export-format-icons';
import { TextExportPanel } from '@liveworkspace/workbench/components/dialogs/TextExportPanel';
import { ImageExportPanel } from './ImageExportPanel';
import { type LaidOutPage, type Tab, tabToJsonText, tabWindowNames } from '@livesite/design';
import {
  downloadBlob,
  exportTabAsPng,
  exportTabAsSvg,
  loadTabImages,
  renderTabToSvg,
} from '@/lib/export-tab';
import { exportTabAsPdf } from '@/lib/export-tab-pdf';
import {
  DEFAULT_PAGE_SCOPE,
  exportPages,
  pageFileLabel,
  tabExportBaseName,
  type PageScope,
} from '@/lib/export-pages';
import { ExportPagePicker } from './ExportPagePicker';
import { ensureIconCatalogs } from '@liveworkspace/workbench/lib/icon-registry';
import { track } from '@/lib/telemetry';
import { currentPageIdNow } from '@/lib/current-page-kind';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';

// Telemetry (docs/specs/017-telemetry/telemetry.md): map the internal format key to the public label
// the dashboard shows. 'file' is the portable .json export.
const EXPORT_LABEL: Record<Format, string> = {
  file: 'JSON',
  png: 'PNG',
  svg: 'SVG',
  pdf: 'PDF',
};

// A text format taken (downloaded or copied) counts as the design's export.
function trackTextExport(format: TextFormat): void {
  track('Document', 'Exported', EXPORT_LABEL[format]);
}

// A Pages tab's pages exported (docs/specs/007-editor/pages-mode.md "Telemetry"): one
// page, or all of them.
const PAGE_EXPORT_LABEL: Record<ImageFormat, string> = {
  png: 'PagesPNG',
  svg: 'PagesSVG',
  pdf: 'PagesPDF',
};
const PAGES_EXPORT_LABEL: Record<ImageFormat, string> = {
  png: 'PagesPNGPages',
  svg: 'PagesSVGPages',
  pdf: 'PagesPDFPages',
};

// The formats Pages mode exports to (docs/specs/007-editor/pages-mode.md "Export"):
// its pages, and the tab itself as JSON. Diagram-tool formats are not offered.
const PAGES_FORMATS: readonly Format[] = ['pdf', 'png', 'svg', 'file'];
// The page formats' card copy in Pages mode, which speaks of pages rather than the tab.
const PAGES_CARD_COPY: Partial<Record<Format, string>> = {
  pdf: 'Every page in one PDF, or a single page, ready to print or share.',
  png: 'A high-resolution image of a page, or a .zip with one per page.',
  svg: 'A scalable vector image of a page, or a .zip with one per page.',
};

type ExportTabDialogProps = {
  tab: Tab;
  designName: string;
  onClose: () => void;
  // 'tab' (default) exports the whole active tab; 'selection' exports a
  // derived tab whose `elements` are just the multi-selection. The caller
  // does the element filtering and hands us the already-scoped `tab`; this
  // flag only drives the copy, filename suffix, and telemetry so the dialog
  // stays a dumb renderer over whatever Tab it's given.
  scope?: 'tab' | 'selection';
  // Owner / design / share context for fetching image bytes so PNG / SVG /
  // PDF embed image + avatar elements (the bitmaps live behind an
  // authenticated endpoint). Absent (e.g. no design id) → images export as
  // their placeholder, same as before.
  imageContext?: { ownerId: string; designId: string; shareCode: string | null };
  // Pages mode's pages (docs/specs/007-editor/pages-mode.md "Export"): PDF, PNG and
  // SVG export all pages or one chosen page, each exactly its sheet. Absent elsewhere.
  pages?: LaidOutPage[];
  // The design's tabs, for the name a stored tab window's frame shows (docs/specs/009-elements/tab-window.md).
  designTabs?: readonly Tab[];
};

const NO_DESIGN_TABS: readonly Tab[] = [];

// The format keys ('file' is the livesite .json).
export type Format = 'pdf' | 'png' | 'svg' | 'file';

// The two text formats each open a view/edit/copy panel; the three image
// formats each open an options-and-download panel (docs/specs/010-palette/style-presets.md / 73).
type TextFormat = 'file';
type ImageFormat = 'png' | 'svg' | 'pdf';
const isTextFormat = (f: Format): f is TextFormat => f === 'file';

// The image preview's load: the icon catalogues, then the image and avatar bitmaps when there is a context.
const loadPreviewImages = async (tab: Tab, imageContext: ExportTabDialogProps['imageContext']) => {
  await ensureIconCatalogs();
  return imageContext ? await loadTabImages(tab, imageContext) : undefined;
};

// Grid card copy, in display order: text formats first, then image formats.
const CARDS: { kind: Format; title: string; description: string }[] = [
  {
    kind: 'file',
    title: 'JSON',
    description: 'A livesite file. Copy it or save a .json to import back with full fidelity.',
  },
  {
    kind: 'png',
    title: 'PNG',
    description: 'A high-resolution image of this tab, for slides or screenshots.',
  },
  {
    kind: 'svg',
    title: 'SVG',
    description: 'A scalable vector image, crisp at any size and editable in design tools.',
  },
  {
    kind: 'pdf',
    title: 'PDF',
    description: 'A single-page PDF of this tab, ready to print or share.',
  },
];

// Per-text-format panel config: the blurb, the download button label + file
// extension + mime, and how to serialise the tab to the editable text.
const TEXT_PANELS: Record<
  TextFormat,
  {
    blurb: string;
    downloadLabel: string;
    ext: string;
    mime: string;
    getText: (tab: Tab) => string;
  }
> = {
  file: {
    blurb:
      "This tab as a livesite JSON export. Edit it here to copy a variant; your edits don't change the tab.",
    downloadLabel: 'Download .json',
    ext: 'livesite-tab.json',
    mime: 'application/json',
    getText: (tab) => tabToJsonText(tab),
  },
};

// Welcome-style overlay: export options as a card grid. Text formats (JSON /
// Markdown) open an editable view/copy panel; image formats
// (PNG / SVG / PDF) open an options-and-download panel with the
// background-pattern toggle. The main grid stays clean — no format-specific
// options bleed onto it.
export function ExportTabDialog({
  tab,
  designName,
  onClose,
  scope = 'tab',
  imageContext,
  pages,
  designTabs,
}: ExportTabDialogProps) {
  const titleId = useId();
  // null = the format grid; otherwise the picked format's sub-panel.
  const [active, setActive] = useState<Format | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The page One page exports (and every preview shows), by its place in the row.
  // It starts on the page in view (docs/specs/007-editor/pages-mode.md "Export"), the first when none is.
  const [pageIndex, setPageIndex] = useState(() =>
    Math.max(0, pages?.findIndex((p) => p.id === currentPageIdNow()) ?? 0),
  );
  const page = pages?.[Math.min(pageIndex, pages.length - 1)];
  // All pages or One page, per format: each starts where DEFAULT_PAGE_SCOPE puts it.
  const [scopes, setScopes] = useState<Partial<Record<ImageFormat, PageScope>>>({});
  const scopeOf = (format: ImageFormat) => scopes[format] ?? DEFAULT_PAGE_SCOPE[format];
  const cards = pages
    ? PAGES_FORMATS.map((kind) => {
        const card = CARDS.find((c) => c.kind === kind)!;
        return { ...card, description: PAGES_CARD_COPY[kind] ?? card.description };
      })
    : CARDS;

  const isSelection = scope === 'selection';
  const baseName = tabExportBaseName(designName, tab.name, isSelection);

  // Image / avatar bitmaps + icon catalogues for the image-format preview, loaded once an image format is picked
  // and reused by the export (export-tab-dialog.tsx).
  const { previewImages, previewReady } = useExportPreviewImages({
    active,
    tab,
    imageContext,
    isTextFormat,
    load: loadPreviewImages,
  });

  // The open text format's text, built once per format and tab change rather than on every render.
  // The panel reads it only as its starting text.
  const activeText = useMemo(
    () => (active && isTextFormat(active) ? TEXT_PANELS[active].getText(tab) : ''),
    [active, tab],
  );

  // Build the preview SVG for the current options — the same SVG the .svg
  // export produces, which PNG / PDF rasterise, so it faithfully previews all
  // three. Stable across renders so the panel can memoise on the toggles.
  // A stored tab window draws as its frame named for its tab, as on the canvas (docs/specs/009-elements/tab-window.md).
  const windowOpts = useMemo(
    () => ({ resolveTabWindow: tabWindowNames(designTabs ?? NO_DESIGN_TABS) }),
    [designTabs],
  );
  const renderPreview = useCallback(
    (opts: { pattern: boolean; hiddenLayers: boolean }) =>
      renderTabToSvg(tab, {
        ...opts,
        images: previewImages,
        page,
        ...windowOpts,
      }),
    [tab, previewImages, page, windowOpts],
  );

  // Render + download an image format with the chosen options (docs/specs/010-palette/style-presets.md).
  const runImageExport = async (
    format: ImageFormat,
    opts: { pattern: boolean; hiddenLayers: boolean },
  ) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      // Reuse the images already loaded for the preview when they're ready;
      // otherwise load them now (icon glyphs come from the async catalogues).
      await ensureIconCatalogs();
      const images = previewReady
        ? previewImages
        : imageContext
          ? await loadTabImages(tab, imageContext)
          : undefined;
      const renderOpts = { ...opts, images, page, ...windowOpts };
      if (pages && page) {
        const pageScope = scopeOf(format);
        const { blob, ext } = await exportPages({
          tab,
          pages,
          page,
          scope: pageScope,
          format,
          opts: renderOpts,
        });
        const name =
          pageScope === 'all' ? baseName : `${baseName} - ${pageFileLabel(page, pages.length)}`;
        downloadBlob(blob, `${name}.${ext}`);
        track(
          'Document',
          'Exported',
          pageScope === 'all' ? PAGES_EXPORT_LABEL[format] : PAGE_EXPORT_LABEL[format],
        );
        onClose();
        return;
      }
      if (format === 'png') {
        downloadBlob(await exportTabAsPng(tab, renderOpts), `${baseName}.png`);
      } else if (format === 'svg') {
        downloadBlob(await exportTabAsSvg(tab, renderOpts), `${baseName}.svg`);
      } else {
        downloadBlob(await exportTabAsPdf(tab, renderOpts), `${baseName}.pdf`);
      }
      track('Document', 'Exported', EXPORT_LABEL[format]);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export failed.');
      setBusy(false);
    }
  };

  const activeCard = active ? CARDS.find((c) => c.kind === active) : null;
  const subtitle = activeCard
    ? isTextFormat(active!)
      ? `Copy this tab as ${activeCard.title}, or download a file.`
      : `Set the image options for ${activeCard.title}, then download.`
    : isSelection
      ? 'Pick a format to export the selected elements.'
      : pages
        ? 'Pick a format to export the pages.'
        : 'Pick a format to export the current tab.';

  return exportTabDialogFrame({
    isSelection,
    titleId,
    subtitle,
    help: <HelpArticleLink article="exportingDiagrams" variant="header" />,
    onClose,
    panel:
      active && isTextFormat(active) ? (
        <TextExportPanel
          formatTitle={CARDS.find((c) => c.kind === active)?.title ?? ''}
          initialText={activeText}
          blurb={TEXT_PANELS[active].blurb}
          downloadLabel={TEXT_PANELS[active].downloadLabel}
          onDownload={(text) => {
            const cfg = TEXT_PANELS[active];
            downloadBlob(new Blob([text], { type: cfg.mime }), `${baseName}.${cfg.ext}`);
            trackTextExport(active);
          }}
          onCopied={() => trackTextExport(active)}
          onBack={() => setActive(null)}
        />
      ) : active ? (
        <ImageExportPanel
          pagePicker={
            pages && page ? (
              <ExportPagePicker
                pages={pages}
                page={page}
                scope={scopeOf(active as ImageFormat)}
                format={active as ImageFormat}
                onScope={(next) => setScopes((s) => ({ ...s, [active as ImageFormat]: next }))}
                onPick={setPageIndex}
              />
            ) : undefined
          }
          label={activeCard!.title}
          // A page: no canvas to tilt or pattern.
          pageExport={!!pages}
          busy={busy}
          error={error}
          renderPreview={renderPreview}
          previewReady={previewReady}
          onExport={(opts) => void runImageExport(active as ImageFormat, opts)}
          onBack={() => {
            setError(null);
            setActive(null);
          }}
        />
      ) : null,
    cards,
    onPick: (kind) => {
      setError(null);
      setActive(kind);
    },
    FormatIcon,
  });
}
