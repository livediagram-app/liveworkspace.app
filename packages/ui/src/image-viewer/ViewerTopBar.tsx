'use client';

// The image viewer's top bar (liveworkspace/docs/specs/006-media/image-viewer.md "What it shows"): the picture's name and
// its place, then Zoom Out, the zoom (back to fit on a press), Zoom In, Download, Open in New Tab, and Help and Close in
// the dark tone of the Help and close pill (close-button.md "Help and the close, one well"). A phone zooms with its
// fingers, so it keeps the name, the place, the two actions, Help and Close.
import type { ReactNode } from 'react';
import {
  lucideDownload,
  lucideExternalLink,
  lucideMinus,
  lucidePlus,
} from '@liveworkspace/icons/lucide';
import { HeaderCloseWell } from '../dialog/HeaderCloseWell';
import { lucideGlyph } from '../icons/lucide-glyph';
import { Tooltip } from '../Tooltip';
import { ZOOM_MAX, ZOOM_MIN, zoomPercent } from './zoom';

const DownloadIcon = /* @__PURE__ */ lucideGlyph(lucideDownload, 18);
const OpenIcon = /* @__PURE__ */ lucideGlyph(lucideExternalLink, 18);
const ZoomInIcon = /* @__PURE__ */ lucideGlyph(lucidePlus, 18);
const ZoomOutIcon = /* @__PURE__ */ lucideGlyph(lucideMinus, 18);

export const VIEWER_BUTTON =
  'relative flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/10 hover:text-white active:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent motion-reduce:transition-none pointer-coarse:size-11';

function BarButton({
  label,
  onClick,
  disabled,
  children,
  wide,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
  // Only from sm up: a phone zooms with its fingers.
  wide?: boolean;
}) {
  return (
    <Tooltip label={label}>
      <button
        type="button"
        aria-label={label}
        disabled={disabled}
        onClick={onClick}
        className={`${VIEWER_BUTTON}${wide ? ' max-sm:hidden' : ''}`}
      >
        {children}
      </button>
    </Tooltip>
  );
}

export function ViewerTopBar({
  name,
  index,
  count,
  scale,
  onZoom,
  onFit,
  onDownload,
  onOpenInNewTab,
  help,
  onClose,
}: {
  name: string;
  index: number;
  count: number;
  scale: number;
  onZoom: (dir: 1 | -1) => void;
  onFit: () => void;
  onDownload: (() => void) | undefined;
  onOpenInNewTab: (() => void) | undefined;
  // The host app's help link in its `header` look; the pill takes it into its dark tone.
  help?: ReactNode;
  onClose: () => void;
}) {
  const percent = `${zoomPercent(scale)}%`;
  return (
    <div
      data-viewer-bar=""
      className="absolute inset-x-0 top-0 z-10 flex h-14 items-center gap-1 bg-gradient-to-b from-slate-950/85 via-slate-950/50 to-transparent pl-4 pr-2 pt-[env(safe-area-inset-top,0px)] sm:pl-5 sm:pr-3"
    >
      <div className="flex min-w-0 flex-1 items-baseline gap-2">
        <h2 className="truncate text-[14px] font-semibold text-white">{name}</h2>
        {count > 1 ? (
          <span aria-hidden className="shrink-0 text-[12px] tabular-nums text-white/65">
            {index + 1} of {count}
          </span>
        ) : null}
      </div>
      <BarButton label="Zoom Out" wide disabled={scale <= ZOOM_MIN} onClick={() => onZoom(-1)}>
        <ZoomOutIcon aria-hidden />
      </BarButton>
      <Tooltip label="Fit to Screen">
        <button
          type="button"
          aria-label="Fit to Screen"
          onClick={onFit}
          className="relative h-10 min-w-14 shrink-0 cursor-pointer rounded-full px-2 text-[12px] font-medium tabular-nums text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 motion-reduce:transition-none max-sm:hidden"
        >
          <span className="text-optical-centre">{percent}</span>
        </button>
      </Tooltip>
      <BarButton label="Zoom In" wide disabled={scale >= ZOOM_MAX} onClick={() => onZoom(1)}>
        <ZoomInIcon aria-hidden />
      </BarButton>
      {onDownload || onOpenInNewTab ? (
        <span aria-hidden className="mx-1 h-5 w-px bg-white/15 max-sm:hidden" />
      ) : null}
      {onDownload ? (
        <BarButton label="Download" onClick={onDownload}>
          <DownloadIcon aria-hidden />
        </BarButton>
      ) : null}
      {onOpenInNewTab ? (
        <BarButton label="Open in New Tab" onClick={onOpenInNewTab}>
          <OpenIcon aria-hidden />
        </BarButton>
      ) : null}
      <span className="ml-1">
        <HeaderCloseWell help={help} onClose={onClose} tone="dark" />
      </span>
    </div>
  );
}
