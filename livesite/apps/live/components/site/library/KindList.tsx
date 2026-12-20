'use client';
// The Section Library's kinds (docs/specs/030-site/section-library.md "The panel"): each with its icon, name and count.
// A column on a desktop; a row of chips that scrolls sideways on a phone.
import type { ComponentType } from 'react';
import {
  lucideArrowRight,
  lucideBookOpenText,
  lucideBookmark,
  lucideChartColumn,
  lucideCompass,
  lucideImage,
  lucideLayers,
  lucideMail,
  lucideMap,
  lucideMessageCircle,
  lucidePenTool,
  lucideQuote,
  lucideSparkles,
  lucideStar,
  lucideTicket,
  lucideUsers,
} from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livesite/ui';
import type { LibraryKindId, LibraryKindRow } from './library-model';

type Icon = ComponentType<{ size?: number }>;

/** LIBRARY_KINDS' icon names, drawn as Lucide glyphs. */
const ICONS: Record<string, Icon> = {
  sparkles: lucideGlyph(lucideSparkles, 16),
  layers: lucideGlyph(lucideLayers, 16),
  pen: lucideGlyph(lucidePenTool, 16),
  book: lucideGlyph(lucideBookOpenText, 16),
  image: lucideGlyph(lucideImage, 16),
  quote: lucideGlyph(lucideQuote, 16),
  users: lucideGlyph(lucideUsers, 16),
  ticket: lucideGlyph(lucideTicket, 16),
  message: lucideGlyph(lucideMessageCircle, 16),
  mail: lucideGlyph(lucideMail, 16),
  'arrow-right': lucideGlyph(lucideArrowRight, 16),
  star: lucideGlyph(lucideStar, 16),
  chart: lucideGlyph(lucideChartColumn, 16),
  compass: lucideGlyph(lucideCompass, 16),
  map: lucideGlyph(lucideMap, 16),
  bookmark: lucideGlyph(lucideBookmark, 16),
};
const Fallback = ICONS.layers!;

export function KindList({
  kinds,
  chosen,
  phone,
  onChoose,
}: {
  kinds: LibraryKindRow[];
  chosen: LibraryKindId;
  phone: boolean;
  onChoose: (kind: LibraryKindId) => void;
}) {
  if (phone) {
    return (
      <div
        role="tablist"
        aria-label="Section Kinds"
        className="flex shrink-0 gap-1.5 overflow-x-auto overscroll-contain border-b border-slate-100 px-3 py-2 dark:border-slate-800"
      >
        {kinds.map((k) => {
          const Glyph = ICONS[k.icon] ?? Fallback;
          const on = k.id === chosen;
          return (
            <button
              key={k.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onChoose(k.id)}
              className={`flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors duration-micro ${
                on
                  ? 'border-cyan-600 bg-cyan-50 text-cyan-900 dark:border-cyan-500 dark:bg-cyan-950 dark:text-cyan-100'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Glyph />
              <span className="text-optical-line whitespace-nowrap">{k.label}</span>
              <span className="text-optical-line text-xs text-slate-500 dark:text-slate-400">
                {k.count}
              </span>
            </button>
          );
        })}
      </div>
    );
  }
  return (
    <nav
      aria-label="Section Kinds"
      className="w-48 shrink-0 overflow-y-auto overscroll-contain border-r border-slate-100 p-2 dark:border-slate-800"
    >
      <ul role="tablist" aria-orientation="vertical" className="flex flex-col gap-0.5">
        {kinds.map((k) => {
          const Glyph = ICONS[k.icon] ?? Fallback;
          const on = k.id === chosen;
          return (
            <li key={k.id} role="none">
              <button
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => onChoose(k.id)}
                className={`flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-left text-sm transition-colors duration-micro ${
                  on
                    ? 'bg-slate-100 font-medium text-slate-900 dark:bg-slate-800 dark:text-slate-50'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
                }`}
              >
                <span className="text-slate-500 dark:text-slate-400">
                  <Glyph />
                </span>
                <span className="min-w-0 flex-1 truncate">{k.label}</span>
                <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  {k.count}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
