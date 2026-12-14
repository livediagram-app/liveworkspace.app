'use client';

// The Quick Style bar's Backdrop (docs/specs/008-canvas/quick-style-panel.md "Sections", docs/specs/011-theme/
// page-designs.md "Backdrop per text box"): the plate under a text's words. The button shows whether a plate is drawn
// now (read from the canvas's page design views), with a spark while the guard decides; the popover is Auto, On and Off
// over one line saying what is drawn now.

import type { TextBackdropChoice } from '@livedocuments/document';
import type { QuickStyleApi } from '@/hooks/canvas/useQuickStyle';
import { usePlatedTexts } from '@/lib/backdrop-plated';
import { QUICK_BACKDROPS, type QuickStyleView } from '@/lib/quick-style';
import { BackdropGlyph, QuickRadioRow } from './quick-style-rows';

const BACKDROP_NAMES: Record<TextBackdropChoice, string> = {
  auto: 'Auto',
  on: 'On',
  off: 'Off',
};

type Backdrop = NonNullable<QuickStyleView['sections']['backdrop']>;
type Drawn = 'all' | 'none' | 'some';

function drawnOf(ids: readonly string[], plated: ReadonlySet<string>): Drawn {
  const n = ids.filter((id) => plated.has(id)).length;
  return n === 0 ? 'none' : n === ids.length ? 'all' : 'some';
}

/** What the row's line says is drawn now. */
export function backdropLine(value: TextBackdropChoice | null, drawn: Drawn): string {
  if (value === null) return 'These texts differ; a pick sets them all.';
  if (value === 'on') return 'On, whatever the theme or design.';
  if (value === 'off') return 'Off, whatever the theme or design.';
  if (drawn === 'all') return 'Auto: drawn now, as the design makes these words hard to read.';
  if (drawn === 'some') return 'Auto: drawn now under some of these texts.';
  return 'Auto: no plate is needed here.';
}

/** The Backdrop row: Auto, On and Off, then the line. */
export function BackdropRow({
  backdrop,
  quickStyle,
  title,
  showTitle,
}: {
  backdrop: Backdrop;
  quickStyle: QuickStyleApi;
  title: string;
  showTitle: boolean;
}) {
  const plated = usePlatedTexts();
  return (
    <div className="flex flex-col gap-1.5">
      <QuickRadioRow<TextBackdropChoice>
        title={title}
        testId="quick-style-backdrop"
        showTitle={showTitle}
        options={QUICK_BACKDROPS.map((b) => ({
          value: b,
          name: BACKDROP_NAMES[b],
          content: (
            <BackdropGlyph
              plate={b === 'on' ? 'drawn' : b === 'off' ? 'struck' : 'empty'}
              spark={b === 'auto'}
            />
          ),
        }))}
        value={backdrop.value}
        onChoose={quickStyle.setBackdrop}
      />
      <p
        data-quick-backdrop-line=""
        // The popover is 166 px wide; a phone's sheet is the screen's width, so the line runs on there.
        className={`${showTitle ? 'max-w-[142px]' : ''} px-0.5 text-[11px] leading-snug text-slate-600 dark:text-slate-300`}
      >
        {backdropLine(backdrop.value, drawnOf(backdrop.ids, plated))}
      </p>
    </div>
  );
}

/** The button: a plate behind the line while one is drawn (all of the selection), the line alone while none is, muted
 *  when some are or the choices differ; a spark while the guard decides. */
export function BackdropIcon({ backdrop }: { backdrop: Backdrop | undefined }) {
  const plated = usePlatedTexts();
  const drawn = backdrop ? drawnOf(backdrop.ids, plated) : 'none';
  const mixed = !backdrop || backdrop.value === null || drawn === 'some';
  return (
    <span
      aria-hidden
      data-mixed={mixed ? '' : undefined}
      data-backdrop-drawn={drawn}
      className={`flex size-4 items-center justify-center [&>svg]:size-4 ${mixed ? 'opacity-45' : ''}`}
    >
      <BackdropGlyph
        plate={drawn === 'none' ? 'empty' : 'drawn'}
        spark={backdrop?.value === 'auto'}
      />
    </span>
  );
}
