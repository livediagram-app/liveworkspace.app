'use client';

// The reader's one quiet line (docs/specs/012-collaboration/reader-insights.md "What the reader sees"; blueprint
// RI16): while their views are being recorded, "The owner can see that you opened this", small and slate under the
// top of the canvas. Never a banner, toast or dialog; gone in Zen and while presenting, and for anyone not counted.
// On a phone a guest's name card shares its row, so while one shows the line steps down below it.
import { lucideEye } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livedocuments/ui';
import { TopCenterRow } from '@liveworkspace/workbench/components/chrome/TopCenter';
import { useEditorChrome } from '@/app/document/[id]/EditorContext';
import { useReaderLineShown } from './useReaderInsightsRecorder';

const EyeIcon = lucideGlyph(lucideEye, 13);

export const READER_LINE_TEXT = 'The owner can see that you opened this';

export function ReaderLine() {
  const shown = useReaderLineShown();
  const hidden = useEditorChrome((s) => s.zenMode || s.slideDeck.presentingAt !== null);
  if (!shown || hidden) return null;
  return (
    <TopCenterRow>
      <p
        role="note"
        data-reader-line=""
        className="pointer-events-none flex items-center gap-1.5 rounded-full max-sm:[body:has([data-name-tray])_&]:mt-12 bg-white/85 px-2.5 py-1 text-xs text-slate-500 shadow-sm ring-1 ring-slate-200/70 backdrop-blur-sm dark:bg-slate-900/80 dark:text-slate-400 dark:ring-slate-700/70"
      >
        <span aria-hidden className="flex shrink-0 text-slate-400 dark:text-slate-400">
          <EyeIcon />
        </span>
        <span className="text-optical-line">{READER_LINE_TEXT}</span>
      </p>
    </TopCenterRow>
  );
}
