'use client';
// A site tab's Export (docs/specs/020-import-export/site-export.md): the site's pages, not the canvas. PDF (every
// page, one PDF page per route), PNG (one page, or a .zip of every page) and the tab's JSON; no SVG, which the grid
// says. Behind PDF and PNG: the size (Desktop, Tablet, Phone), the pages, a preview drawn by the export itself, and
// Download, which says which page it is drawing.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  exportTabDialogFrame,
  type FormatCardCopy,
} from '@liveworkspace/workbench/components/dialogs/export-tab-dialog';
import { TextExportPanel } from '@liveworkspace/workbench/components/dialogs/TextExportPanel';
import { SegmentSlider } from '@liveworkspace/workbench/components/primitives/SegmentSlider';
import { ACTIVE_SEGMENT, BackBar, Button, SEGMENT_TRACK, Select } from '@livesite/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { tabToJsonText, type Tab } from '@livesite/design';
import type { Breakpoint, Site } from '@livesite/design/site';
import { FormatIcon } from './export-format-icons';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { useConnectedReads } from '@/components/site/connected/useConnectedReads';
import { useSiteEditor } from '@/components/site/site-editor-store';
import { downloadBlob } from '@/lib/export-tab';
import { tabExportBaseName } from '@/lib/export-pages';
import {
  DEFAULT_SITE_SCOPE,
  exportSitePages,
  previewSitePage,
  siteExportAssets,
  siteExportOutcome,
  sitePageLabel,
  type SiteExportFormat,
  type SitePageScope,
} from '@/lib/site-export';
import { sanitizeFilename } from '@liveworkspace/model-core/file-name';
import { track } from '@/lib/telemetry';

type Format = SiteExportFormat | 'file';

const CARDS: FormatCardCopy<Format>[] = [
  {
    kind: 'pdf',
    title: 'PDF',
    description:
      'Every page in one PDF, a page per route, or a single page, ready to print or share.',
  },
  {
    kind: 'png',
    title: 'PNG',
    description: 'A full-length image of a page, or a .zip with one per page.',
  },
  {
    kind: 'file',
    title: 'JSON',
    description:
      'The whole site as a livesite file, to keep or import back with everything intact.',
  },
];

const SIZES: [Breakpoint, string][] = [
  ['desktop', 'Desktop'],
  ['tablet', 'Tablet'],
  ['phone', 'Phone'],
];
const SCOPES: [SitePageScope, string][] = [
  ['all', 'All Pages'],
  ['one', 'One Page'],
];

const LABEL: Record<SiteExportFormat, Record<SitePageScope, string>> = {
  png: { one: 'SitePNG', all: 'SitePNGPages' },
  pdf: { one: 'SitePDF', all: 'SitePDFPages' },
};

// The preview's width in its frame, as wide as the size is against Desktop's, so a phone page reads as a phone.
const PREVIEW_WIDTH: Record<Breakpoint, string> = { desktop: '100%', tablet: '66%', phone: '32%' };

function Segments<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: [T, string][];
  value: T;
  onChange: (next: T) => void;
  className: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`relative grid rounded-lg p-0.5 ${SEGMENT_TRACK} ${className}`}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      <SegmentSlider
        count={options.length}
        index={options.findIndex(([id]) => id === value)}
        className={ACTIVE_SEGMENT}
      />
      {options.map(([id, text]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={`relative z-10 min-h-8 rounded-md px-2 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand-600 ${
            value === id
              ? 'text-white'
              : 'text-slate-600 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function SiteExportDialog({
  tab,
  site,
  designName,
  onClose,
}: {
  tab: Tab;
  site: Site;
  designName: string;
  onClose: () => void;
}) {
  const titleId = useId();
  const [active, setActive] = useState<Format | null>(null);
  const [breakpoint, setBreakpoint] = useState<Breakpoint>('desktop');
  const [scopes, setScopes] = useState<Partial<Record<SiteExportFormat, SitePageScope>>>({});
  const currentPage = useSiteEditor((s) => s.pageId);
  const scheme = useSiteEditor((s) => s.scheme);
  const connected = useConnectedReads(site);
  const [pageId, setPageId] = useState(() =>
    site.pages.some((p) => p.id === currentPage) ? currentPage! : (site.pages[0]?.id ?? ''),
  );
  const page = site.pages.find((p) => p.id === pageId) ?? site.pages[0];
  const [progress, setProgress] = useState<{ index: number; count: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = progress !== null;
  const baseName = tabExportBaseName(designName, tab.name, false);
  const image = active === 'png' || active === 'pdf' ? active : null;
  const scope = image ? (scopes[image] ?? DEFAULT_SITE_SCOPE[image]) : 'one';

  // One set of fetched pictures and faces for every preview while the dialog is open.
  const assets = useMemo(() => siteExportAssets(site), [site]);
  const [preview, setPreview] = useState<{ key: string; url: string | null; failed: boolean }>({
    key: '',
    url: null,
    failed: false,
  });
  const previewKey = image && page ? `${page.id}|${breakpoint}` : '';
  // The preview on screen, given back when the next replaces it and when the dialog closes.
  const shownUrl = useRef<string | null>(null);
  useEffect(
    () => () => {
      if (shownUrl.current) URL.revokeObjectURL(shownUrl.current);
    },
    [],
  );
  useEffect(() => {
    if (!previewKey || !page) return;
    let cancelled = false;
    previewSitePage(site, page.id, { breakpoint, connected, scheme, assets })
      .then((url) => {
        if (cancelled) return URL.revokeObjectURL(url);
        if (shownUrl.current) URL.revokeObjectURL(shownUrl.current);
        shownUrl.current = url;
        setPreview({ key: previewKey, url, failed: false });
      })
      .catch(() => {
        if (!cancelled) setPreview({ key: previewKey, url: null, failed: true });
      });
    return () => {
      cancelled = true;
    };
  }, [previewKey, page, site, breakpoint, connected, scheme, assets]);
  const shown = preview.key === previewKey ? preview : null;

  const run = async (format: SiteExportFormat) => {
    if (busy || !page) return;
    setError(null);
    setProgress({ index: 0, count: scope === 'all' ? site.pages.length : 1 });
    try {
      const pages = scope === 'all' ? site.pages : [page];
      const { blob, ext } = await exportSitePages({
        site,
        pages,
        format,
        breakpoint,
        connected,
        scheme,
        onPage: (index, count) => setProgress({ index, count }),
      });
      const name =
        scope === 'all'
          ? baseName
          : `${baseName} - ${sanitizeFilename(sitePageLabel(page), 'page')}`;
      downloadBlob(blob, `${name}.${ext}`);
      track('Document', 'Exported', LABEL[format][scope]);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export failed.');
      setProgress(null);
    }
  };

  const activeCard = active ? CARDS.find((c) => c.kind === active) : null;
  const subtitle = activeCard
    ? active === 'file'
      ? 'Copy this site as JSON, or download a file.'
      : `Choose the size and pages for ${activeCard.title}, then download.`
    : "Pick a format to export the site's pages.";

  const panel =
    active === 'file' ? (
      <TextExportPanel
        formatTitle="JSON"
        initialText={tabToJsonText(tab)}
        blurb="This site as a livesite JSON export. Edit it here to copy a variant; your edits don't change the site."
        downloadLabel="Download .json"
        onDownload={(text) => {
          downloadBlob(
            new Blob([text], { type: 'application/json' }),
            `${baseName}.livesite-tab.json`,
          );
          track('Document', 'Exported', 'JSON');
        }}
        onCopied={() => track('Document', 'Exported', 'JSON')}
        onBack={() => setActive(null)}
      />
    ) : image && page ? (
      <div>
        <BackBar
          label="All Formats"
          current={activeCard!.title}
          onClick={() => {
            setError(null);
            setActive(null);
          }}
          disabled={busy}
        />
        <div className="mt-3 flex flex-col gap-2.5 rounded-lg bg-slate-50 px-3 py-3 dark:bg-slate-800/60">
          <div className="flex flex-wrap items-center gap-3">
            <Segments
              label="Size"
              options={SIZES}
              value={breakpoint}
              onChange={setBreakpoint}
              className="w-full sm:w-64"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Segments
              label="Pages to export"
              options={SCOPES}
              value={scope}
              onChange={(next) => setScopes((s) => ({ ...s, [image]: next }))}
              className="w-56"
            />
            {site.pages.length > 1 ? (
              <Select
                aria-label={scope === 'one' ? 'Page to export' : 'Page to preview'}
                size="sm"
                className="min-w-40 flex-1"
                value={page.id}
                onChange={(e) => setPageId(e.target.value)}
              >
                {site.pages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {scope === 'one' ? sitePageLabel(p) : `Preview: ${sitePageLabel(p)}`}
                  </option>
                ))}
              </Select>
            ) : null}
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {siteExportOutcome(scope, image, site.pages.length)}
          </p>
        </div>
        <div className="mb-4 mt-3 flex h-56 justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-900">
          {shown?.url ? (
            // eslint-disable-next-line @next/next/no-img-element -- an object URL the export drew, not a page asset
            <img
              data-testid="export-preview"
              src={shown.url}
              alt={`${sitePageLabel(page)} at ${SIZES.find(([id]) => id === breakpoint)![1]} width, as it will download`}
              className="h-full rounded-sm object-cover object-top shadow-sm"
              style={{ width: PREVIEW_WIDTH[breakpoint] }}
            />
          ) : (
            <span className="self-center text-xs text-slate-600 dark:text-slate-300">
              {shown?.failed ? "The preview couldn't be drawn." : 'Preparing preview…'}
            </span>
          )}
        </div>
        {error ? (
          <Callout tone="error" role="alert" className="mt-4">
            {error}
          </Callout>
        ) : null}
        <div className="mt-4 flex items-center justify-end gap-3">
          <Button variant="primary" size="md" onClick={() => void run(image)} busy={busy}>
            {progress
              ? progress.count > 1
                ? `Drawing Page ${progress.index + 1} of ${progress.count}…`
                : 'Exporting…'
              : `Download ${activeCard!.title}`}
          </Button>
        </div>
      </div>
    ) : null;

  return exportTabDialogFrame({
    isSelection: false,
    titleId,
    subtitle,
    help: <HelpArticleLink article="exportingDiagrams" variant="header" />,
    onClose,
    panel,
    cards: CARDS,
    onPick: (kind) => {
      setError(null);
      setActive(kind);
    },
    FormatIcon,
    footnote:
      "SVG isn't offered for a site: a web page is HTML and CSS, not vector art. PNG and PDF draw each page as it publishes.",
  });
}
