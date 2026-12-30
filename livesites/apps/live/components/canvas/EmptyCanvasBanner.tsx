'use client';

import {
  EMPTY_CARD_VIEWER_LINE,
  EmptyCanvasArtFrame,
  EmptyCanvasCard,
} from '@liveworkspace/workbench/components/canvas/EmptyCanvasCard';

// livesites's empty-canvas card (docs/specs/007-editor/new-site-route.md "The empty-canvas hint"): the card every
// editor shares (@liveworkspace/workbench EmptyCanvasCard), shown to a Participant or Viewer while the tab has no
// site yet. An Editor gets Start a Site instead. Neither can add anything until there is a site, so both read the
// passive line.
export function EmptyCanvasBanner({ tabId, tabName }: { tabId: string; tabName: string }) {
  return (
    <EmptyCanvasCard
      tabId={tabId}
      tabName={tabName}
      art={<SiteItemArt />}
      line={EMPTY_CARD_VIEWER_LINE}
    />
  );
}

const BRAND = 'var(--color-brand-500)';
const LINE = 'color-mix(in srgb, var(--color-brand-500) 45%, transparent)';

// An artboard: a shape, a circle and a pen curve with its handles. Decorative.
function SiteItemArt() {
  return (
    <EmptyCanvasArtFrame>
      <rect
        x="22"
        y="10"
        width="76"
        height="52"
        rx="5"
        className="fill-white dark:fill-slate-900"
        stroke={BRAND}
        strokeWidth="1.6"
      />
      <rect x="30" y="20" width="22" height="16" rx="3" fill={LINE} />
      <circle cx="78" cy="28" r="8" fill="none" stroke={BRAND} strokeWidth="1.6" />
      <path
        d="M32 52c10-12 22 4 34-6s14-2 22 2"
        stroke={BRAND}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <rect
        x="62.5"
        y="43.5"
        width="5"
        height="5"
        rx="1"
        className="fill-white dark:fill-slate-900"
        stroke={BRAND}
        strokeWidth="1.2"
      />
    </EmptyCanvasArtFrame>
  );
}
