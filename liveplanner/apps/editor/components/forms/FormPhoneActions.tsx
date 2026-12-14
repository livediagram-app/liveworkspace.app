'use client';

// The form status bar's second row on a phone (docs/specs/030-forms/forms.md "Hearing about responses"): an Editor's
// actions spread evenly across the width, so none is cut off at 320 px. Summary, Preview (Edit Form while
// previewing), Share Form and the cog, each its glyph and its name; below 380 px the glyph alone, still named by its
// accessible name and tooltip. Preview and Share Form sit here because the corner card that holds them on a desktop
// is not drawn on a phone.
import type { ReactNode } from 'react';
import { Tooltip, lucideGlyph } from '@liveplanner/ui';
import { lucideChartColumn, lucideEye, lucidePencil } from '@liveworkspace/icons/lucide';
import { HeaderShareIcon } from '@liveworkspace/workbench/components/chrome/EditorCornerActions';

const SummaryIcon = lucideGlyph(lucideChartColumn, 15);
const EyeIcon = lucideGlyph(lucideEye, 15);
const EditIcon = lucideGlyph(lucidePencil, 15);

/** A phone row's name: shown from 380 px, where every name fits its quarter whole; the glyph alone below (still the
 * button's accessible name). Never clipped: a clipping box would cut the optically trimmed line's descenders. */
export const PHONE_ACTION_NAME = 'text-optical-centre whitespace-nowrap max-[379px]:sr-only';

// One evenly spread control: 36 px tall, its glyph and name centred, pressed in the brand's soft fill.
const ACTION =
  'relative flex h-9 min-w-0 cursor-pointer items-center justify-center gap-1 rounded-lg px-1 touch-target-y text-[12px] font-medium transition';
const REST =
  'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white';
const ON = 'bg-brand-50 text-brand-800 dark:bg-brand-500/20 dark:text-brand-100';

export type FormPhoneActionsProps = {
  // The Summary's switch, where there is one to show.
  summary?: { on: boolean; toggle: () => void } | null;
  // Previewing, and its switch (Preview, or Edit Form back to the builder).
  preview: boolean;
  togglePreview: () => void;
  // Whether the form has a link, and Share Form's opener.
  published: boolean;
  onShare: () => void;
  // The form's cog (FormSettingsButton), absent while previewing.
  settings?: ReactNode;
};

export function FormPhoneActions({
  summary,
  preview,
  togglePreview,
  published,
  onShare,
  settings,
}: FormPhoneActionsProps) {
  const previewName = preview ? 'Edit Form' : 'Preview';
  const PreviewIcon = preview ? EditIcon : EyeIcon;
  return (
    // Equal quarters by grid: as flex items the padded buttons took their padding on top of an equal share, leaving
    // the cog's unpadded wrapper the narrowest.
    <div
      data-form-phone-actions=""
      className="grid auto-cols-fr grid-flow-col items-center gap-0.5"
    >
      {summary ? (
        <Tooltip label="Summary">
          <button
            type="button"
            aria-pressed={summary.on}
            onClick={summary.toggle}
            className={`${ACTION} ${summary.on ? ON : REST}`}
          >
            <SummaryIcon aria-hidden className="shrink-0" />
            <span className={PHONE_ACTION_NAME}>Summary</span>
          </button>
        </Tooltip>
      ) : null}
      <Tooltip label={previewName}>
        <button
          type="button"
          aria-pressed={preview}
          onClick={togglePreview}
          className={`${ACTION} ${preview ? ON : REST}`}
        >
          <PreviewIcon aria-hidden className="shrink-0" />
          <span className={PHONE_ACTION_NAME}>{previewName}</span>
        </button>
      </Tooltip>
      <Tooltip label="Share Form">
        <button
          type="button"
          aria-pressed={published}
          aria-label="Share Form"
          onClick={onShare}
          className={`${ACTION} ${published ? ON : REST}`}
        >
          <HeaderShareIcon />
          {/* "Share" fits a phone's quarter; the accessible name keeps the whole. */}
          <span aria-hidden className={PHONE_ACTION_NAME}>
            Share
          </span>
        </button>
      </Tooltip>
      {settings ? (
        // The cog fills its quarter as the others do.
        <span className="flex min-w-0 [&>button]:h-9 [&>button]:w-full [&>button]:min-w-0 [&>button]:gap-1 [&>button]:rounded-lg [&>button]:px-1 [&>button]:text-[12px]">
          {settings}
        </span>
      ) : null}
    </div>
  );
}
