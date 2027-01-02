'use client';

import { lucideX } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '../icons/lucide-glyph';
import { Tooltip } from '../Tooltip';
import { useDialogDismiss } from './dialog-dismiss';
import { useDialogInline } from './dialog-slot';

// The one close every modal and drawer header wears (liveworkspace/docs/specs/022-interface-design/close-button.md):
// the phone Apps drawer's X in a 44 px circle, the same on a phone and a desktop, so it is as easy to hit with a
// thumb as it is to find with a pointer. Its well is a translucent ink rather than a flat grey, so on white it is the
// drawer's slate-100 and on a tinted band (the hero header's, the start panel's) it takes the band's hue instead of
// sitting on it as a grey disc. `tone="dark"` is the same circle over a dark bar (a video's). A header that hands it
// a longer name ("Close Version History") keeps that name, and its tooltip says it. The guard
// (close-button-guard.test.ts) fails a modal or drawer that types its own. In a phone sheet it closes through the
// dialog (useDialogDismiss), so the sheet slides out before `onClick` runs.

const CloseGlyph = /* @__PURE__ */ lucideGlyph(lucideX, 18);

// Each tone carries its ring: the brand's, white on a dark ground or the brand's own colour, where that would be lost.
const TONES = {
  light:
    'bg-slate-900/[0.055] text-slate-700 hover:bg-slate-900/10 active:bg-slate-900/15 dark:bg-white/[0.08] dark:text-slate-200 dark:hover:bg-white/[0.14] dark:active:bg-white/20 focus-visible:outline-brand-600 dark:focus-visible:outline-brand-400',
  dark: 'bg-white/10 text-white hover:bg-white/20 active:bg-white/25 focus-visible:outline-white',
  // Inside a well it shares with the header's other actions (HeroDialogHeader `joinClose`): the well is the light
  // tone's, so its half of the well (round only at the end) shows only on hover and press.
  grouped:
    'text-slate-700 hover:bg-slate-900/[0.07] active:bg-slate-900/[0.12] dark:text-slate-200 dark:hover:bg-white/[0.1] dark:active:bg-white/[0.16] focus-visible:outline-brand-600 dark:focus-visible:outline-brand-400',
  // The dark tone's X inside the dark pill (HeaderCloseWell `tone="dark"`): the pill holds the well, so its half
  // lights only on hover and press, as the dark tone's circle does.
  'grouped-dark': 'text-white hover:bg-white/20 active:bg-white/25 focus-visible:outline-white',
} as const;

type DialogCloseButtonProps = {
  onClick: () => void;
  /** The accessible name and tooltip; "Close" unless the header names what it closes. */
  label?: string;
  /** `dark` over a dark bar or a card in the brand's colour; `grouped` inside a shared well (`grouped-dark` inside a
   *  dark one); the default reads on white, slate and a tinted band, light and dark. */
  tone?: keyof typeof TONES;
};

export function DialogCloseButton({
  onClick,
  label = 'Close',
  tone = 'light',
}: DialogCloseButtonProps) {
  const dismiss = useDialogDismiss();
  // Inside Tools the popover's own close, beside its back bar, closes it.
  if (useDialogInline()) return null;
  return (
    <Tooltip label={label}>
      <button
        type="button"
        onClick={() => dismiss(onClick)}
        aria-label={label}
        data-dialog-close=""
        className={`flex size-11 shrink-0 cursor-pointer items-center justify-center ${tone === 'grouped' || tone === 'grouped-dark' ? 'rounded-r-full' : 'rounded-full'} transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none ${TONES[tone]}`}
      >
        <CloseGlyph aria-hidden />
      </button>
    </Tooltip>
  );
}
