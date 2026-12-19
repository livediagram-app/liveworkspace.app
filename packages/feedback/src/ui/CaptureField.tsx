'use client';

// Show Us (liveworkspace/docs/specs/007-community/feedback.md "The window", 4): with no capture, a dashed tile,
// Capture Part of the Screen; with one, the very image that will be sent (a thumbnail beside the words on a phone),
// "Text hidden. This is exactly what we'll see.", Retake and Remove; while it is drawn, that same frame with a spinner in
// the image's place and "Blocking Out Text…". A failed capture says so and keeps the tile, to try again.
import { lucideGlyph } from '@liveworkspace/ui';
import { lucideScan, lucideShieldCheck } from '@liveworkspace/icons/lucide';
import type { Capture } from './capture';

export type CaptureState =
  { kind: 'none'; failed?: boolean } | { kind: 'taking' } | { kind: 'kept'; capture: Capture };

const ScanIcon = lucideGlyph(lucideScan, 18);
const ShieldIcon = lucideGlyph(lucideShieldCheck, 14);

// A faint checkerboard behind the preview, so a white or transparent edge reads as the image's edge.
const CHECKERS =
  'bg-[length:12px_12px] bg-[position:0_0,6px_6px] bg-[image:linear-gradient(45deg,rgb(148_163_184/0.12)_25%,transparent_25%,transparent_75%,rgb(148_163_184/0.12)_75%),linear-gradient(45deg,rgb(148_163_184/0.12)_25%,transparent_25%,transparent_75%,rgb(148_163_184/0.12)_75%)]';

const TILE =
  'flex min-h-16 w-full items-center gap-3 rounded-[10px] border-[1.5px] border-dashed border-slate-300 bg-slate-50 px-3.5 py-3 text-left dark:border-slate-600 dark:bg-slate-900/60';
const ICON_TILE =
  'flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300';
// Retake and Remove: quiet text buttons alike (a remove is never red), 44px tall on a phone.
const ACTION =
  'inline-flex h-8 cursor-pointer items-center rounded-lg px-2.5 text-[13px] font-medium text-brand-700 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 max-sm:h-11 max-sm:text-sm dark:text-brand-300 dark:hover:bg-brand-500/15';

export function CaptureField({
  state,
  onCapture,
  onRemove,
  labelId,
}: {
  state: CaptureState;
  onCapture: () => void;
  onRemove: () => void;
  labelId: string;
}) {
  if (state.kind === 'kept' || state.kind === 'taking') {
    // While the capture is drawn the preview stands in its place at once, a spinner where the image will be, so the
    // window never jumps when the image arrives.
    const capture = state.kind === 'kept' ? state.capture : null;
    return (
      <div
        role={capture ? 'group' : 'status'}
        aria-labelledby={labelId}
        aria-busy={capture ? undefined : true}
        data-feedback-preview={capture ? '' : 'taking'}
        className="overflow-hidden rounded-[10px] border border-slate-200 max-sm:flex dark:border-slate-700"
      >
        <div
          className={`flex h-[132px] items-center justify-center p-3 max-sm:h-[120px] max-sm:w-24 max-sm:shrink-0 max-sm:border-r max-sm:border-slate-200 max-sm:p-2 dark:max-sm:border-slate-700 ${CHECKERS} bg-slate-50 dark:bg-slate-900/60`}
        >
          {capture ? (
            <img
              src={capture.url}
              alt="The capture that will be sent, its text blocked out"
              className="max-h-full max-w-full rounded-md object-contain shadow-sm ring-1 ring-slate-900/5 dark:ring-white/10"
            />
          ) : (
            <span
              aria-hidden="true"
              className="size-6 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600 motion-reduce:animate-none dark:border-brand-500/30 dark:border-t-brand-300"
            />
          )}
        </div>
        <div className="flex min-h-12 items-center justify-between gap-3 border-t border-slate-200 py-2 pl-3 pr-2 max-sm:flex-1 max-sm:flex-col max-sm:items-start max-sm:justify-between max-sm:border-t-0 max-sm:py-2.5 dark:border-slate-700">
          {capture ? (
            <>
              <span className="flex items-start gap-1.5 text-xs leading-4 text-slate-700 dark:text-slate-200">
                <ShieldIcon className="mt-px shrink-0 text-emerald-700 dark:text-emerald-400" />
                Text hidden. This is exactly what we'll see.
              </span>
              <span className="flex shrink-0 gap-1">
                <button type="button" className={ACTION} onClick={onCapture}>
                  Retake
                </button>
                <button type="button" className={ACTION} onClick={onRemove}>
                  Remove
                </button>
              </span>
            </>
          ) : (
            <span className="flex items-start gap-1.5 text-xs leading-4 text-slate-700 dark:text-slate-200">
              <ShieldIcon className="mt-px shrink-0 text-emerald-700 dark:text-emerald-400" />
              Blocking Out Text…
            </span>
          )}
        </div>
      </div>
    );
  }
  return (
    <button
      type="button"
      aria-describedby={`${labelId}-hint`}
      onClick={onCapture}
      className={`${TILE} cursor-pointer text-slate-900 transition-colors hover:border-brand-400 hover:bg-brand-50/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-slate-100 dark:hover:border-brand-400 dark:hover:bg-brand-500/10`}
    >
      <span className={ICON_TILE}>
        <ScanIcon />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm font-medium max-sm:text-[15px]">Capture Part of the Screen</span>
        <span
          id={`${labelId}-hint`}
          className={`text-xs leading-4 ${state.failed ? 'text-rose-700 dark:text-rose-400' : 'text-slate-600 dark:text-slate-400'}`}
        >
          {state.failed
            ? "That part of the screen couldn't be captured. Try again."
            : 'Any text is blocked out before it leaves your device'}
        </span>
      </span>
    </button>
  );
}
