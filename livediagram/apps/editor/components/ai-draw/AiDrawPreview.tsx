'use client';

// A waiting draft's preview (docs/specs/024-agents/ai-drawing.md "The tool"): the tab as the change would leave it,
// drawn by the export's own renderer (so it is what the canvas will show, in the tab's theme), each element the change
// adds or changes outlined in the brand colour, then Accept, Try Again and Discard. It never changes the canvas.
import { useMemo } from 'react';
import { sanitizedHtml } from '@liveworkspace/trusted-types/sanitize';
import { Button, htmlProps } from '@livediagram/ui';
import { isBoxed, rotationOf, type Appearance, type Tab } from '@livediagram/document';
import type { AiDrawDraft } from '@livediagram/api-schema';
import { useAppearance } from '@/hooks/ui/useAppearance';
import { useExportArt, type ImageSource } from '@/hooks/ui/useExportArt';
import { tabAsSeen } from '@/lib/export-as-seen';
import { renderTabToSvg } from '@/lib/export-tab';
import type { ExportImageMap } from '@/lib/export-tab-images';
import { readAt } from '@liveworkspace/workbench/lib/read-at';

// The outline sits this far outside a touched box.
const OUTLINE_PAD_PX = 6;

/** The preview's picture: the tab with the draft's elements as the viewer's canvas will draw them, the touched boxes
 *  outlined. Exported for tests. */
export function previewSvg(
  tab: Tab,
  draft: AiDrawDraft,
  opts: { appearance?: Appearance; images?: ExportImageMap } = {},
): string {
  const seen = tabAsSeen({ ...tab, elements: draft.preview }, opts.appearance);
  const svg = renderTabToSvg(seen, { images: opts.images });
  const touched = new Set(draft.touched);
  const outlines = draft.preview
    .filter((el) => touched.has(el.id) && isBoxed(el))
    .map((el) => {
      const box = el as { x: number; y: number; width: number; height: number };
      const turn = rotationOf(el);
      const turned = turn
        ? ` transform="rotate(${turn} ${box.x + box.width / 2} ${box.y + box.height / 2})"`
        : '';
      return `<rect x="${box.x - OUTLINE_PAD_PX}" y="${box.y - OUTLINE_PAD_PX}" width="${box.width + OUTLINE_PAD_PX * 2}" height="${box.height + OUTLINE_PAD_PX * 2}" rx="8" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="8 5"${turned}/>`;
    })
    .join('');
  const end = svg.lastIndexOf('</svg>');
  return end < 0 ? svg : `${svg.slice(0, end)}${outlines}</svg>`;
}

export function AiDrawPreview({
  tab,
  draft,
  images,
  busy,
  onAccept,
  onTryAgain,
  onDiscard,
}: {
  tab: Tab;
  draft: AiDrawDraft;
  // Where the tab's photos are read from.
  images: ImageSource | null | undefined;
  busy: boolean;
  onAccept: () => void;
  onTryAgain: () => void;
  onDiscard: () => void;
}) {
  const { appearance } = useAppearance();
  const drawn = useMemo(() => ({ ...tab, elements: draft.preview }), [tab, draft]);
  const art = useExportArt(drawn, images);
  const svg = useMemo(
    () => readAt(art.iconsReady, () => previewSvg(tab, draft, { appearance, images: art.images })),
    [tab, draft, appearance, art],
  );
  const words =
    draft.mode === 'create'
      ? 'The new drawing, as it would land'
      : 'This tab with the change, the changed elements outlined';
  return (
    <div data-ai-draw-preview="" className="mt-2.5 flex flex-col gap-2">
      <div className="flex h-56 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-900">
        <div
          role="img"
          aria-label={words}
          className="flex max-h-full max-w-full items-center justify-center text-brand-700 dark:text-brand-300 [&>svg]:h-auto [&>svg]:max-h-[208px] [&>svg]:w-auto [&>svg]:max-w-full"
          {...htmlProps(sanitizedHtml(svg))}
        />
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button variant="primary" size="sm" disabled={busy} onClick={onAccept}>
          {busy ? 'Applying…' : 'Accept'}
        </Button>
        <Button variant="secondary" size="sm" disabled={busy} onClick={onTryAgain}>
          Try Again
        </Button>
        <Button variant="ghost" size="sm" disabled={busy} onClick={onDiscard}>
          Discard
        </Button>
      </div>
    </div>
  );
}
