'use client';
// Where a section card dragged from the category bar will land (docs/specs/030-site/section-library.md "In the
// category bar"): before the first of the page's own sections whose middle is below the pointer, else at the end. While
// a drag is over a frame a line across it says so ("Drops Before Features", "Drops at the End"), drawn at screen size
// whatever the zoom, as the Add Section line is.
import { kindLabel } from '@livesites/templates/site';
import type { SiteSection } from '@livesites/design/site';

/** A drop's place among the page's own sections, and where its line is, in the frame wrap's own px. */
export type DropPlace = { index: number; y: number };

/** Where a drop at `clientY` lands in the frame inside `wrap`, at `zoom`. */
export function dropPlace(
  wrap: HTMLElement,
  ids: readonly string[],
  clientY: number,
  zoom: number,
): DropPlace {
  const top = wrap.getBoundingClientRect().top;
  const root = wrap.querySelector('[data-site-frame]')?.shadowRoot;
  if (!root) return { index: ids.length, y: 0 };
  let lastBottom: number | null = null;
  for (let i = 0; i < ids.length; i++) {
    const el = root.querySelector(`[data-section="${CSS.escape(ids[i]!)}"]`);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (clientY < r.top + r.height / 2) return { index: i, y: (r.top - top) / zoom };
    lastBottom = r.bottom;
  }
  return { index: ids.length, y: lastBottom === null ? 0 : (lastBottom - top) / zoom };
}

/** The line's words: the section it goes before, or the end. */
export function dropWords(own: readonly Pick<SiteSection, 'kind'>[], index: number): string {
  const before = own[index];
  return before ? `Drops Before ${kindLabel(before.kind)}` : 'Drops at the End';
}

export function DropMarker({ y, words, zoom }: { y: number; words: string; zoom: number }) {
  return (
    <div
      aria-hidden
      data-site-drop-marker=""
      className="pointer-events-none absolute inset-x-0 z-10 flex items-center justify-center"
      style={{ top: y, height: 0 }}
    >
      <div
        className="absolute inset-x-0 border-t-cyan-600 dark:border-t-cyan-400"
        style={{ borderTopWidth: Math.max(2, 3 / zoom), borderTopStyle: 'solid' }}
      />
      <span
        className="relative rounded-full bg-cyan-700 px-2.5 py-1 text-xs font-semibold text-white shadow-md dark:bg-cyan-600"
        style={{ transform: `scale(${1 / zoom})` }}
      >
        <span className="text-optical-line">{words}</span>
      </span>
    </div>
  );
}
