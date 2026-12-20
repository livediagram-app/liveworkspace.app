'use client';
// The Section Library's kinds (docs/specs/030-site/section-library.md "The panel"): each with its icon, name and count.
// A column on a desktop; a row of chips that scrolls sideways on a phone.
import { Fragment, type ComponentType } from 'react';
import { BrandMark } from '@liveworkspace/brand';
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

/** A row's mark: a Connected kind wears its app's logo. */
function Mark({ row }: { row: LibraryKindRow }) {
  if (row.app) return <BrandMark app={row.app} className="size-4 shrink-0" />;
  const Glyph = ICONS[row.icon] ?? Fallback;
  return <Glyph />;
}

/** Whether the Connected group starts at row `i`. */
const groupStarts = (kinds: LibraryKindRow[], i: number) => !!kinds[i]?.app && !kinds[i - 1]?.app;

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
        {kinds.map((k, i) => {
          const on = k.id === chosen;
          return (
            <Fragment key={k.id}>
              {groupStarts(kinds, i) ? (
                <span aria-hidden className="my-2 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />
              ) : null}
              <button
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
                <Mark row={k} />
                <span className="text-optical-line whitespace-nowrap">{k.label}</span>
                {k.app ? null : (
                  <span className="text-optical-line text-xs text-slate-500 dark:text-slate-400">
                    {k.count}
                  </span>
                )}
              </button>
            </Fragment>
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
        {kinds.map((k, i) => {
          const on = k.id === chosen;
          return (
            <Fragment key={k.id}>
              {groupStarts(kinds, i) ? (
                <li
                  role="presentation"
                  className="mt-3 px-2.5 pb-1 text-xs font-semibold text-slate-500 dark:text-slate-400"
                >
                  Connected
                </li>
              ) : null}
              <li role="none">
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
                    <Mark row={k} />
                  </span>
                  <span className="min-w-0 flex-1 truncate">{k.label}</span>
                  {k.app ? (
                    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      Live
                    </span>
                  ) : (
                    <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {k.count}
                    </span>
                  )}
                </button>
              </li>
            </Fragment>
          );
        })}
      </ul>
    </nav>
  );
}
