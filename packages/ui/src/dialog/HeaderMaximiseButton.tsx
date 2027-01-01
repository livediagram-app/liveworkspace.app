'use client';

import { lucideMaximize2, lucideMinimize2 } from '@liveworkspace/icons/lucide';
import type { MouseEvent } from 'react';
import { lucideGlyph } from '../icons/lucide-glyph';
import { Tooltip } from '../Tooltip';
import { useHeaderWellTone, type HeaderWellTone } from './header-well-tone';

// The Maximise of a header's Help and close pill (liveworkspace/docs/specs/022-interface-design/close-button.md
// "Maximise, inside the pill"): a part of the pill as the ⋯ is, a 44 px square between two hairlines, just before the
// close. Maximised, its glyph turns to Minimise and its name says so. Its lit shape is its part of the pill, square at
// both hairlines (HeaderCloseWell rounds the end that is the pill's when it has no Help or no close).

const MaximiseGlyph = /* @__PURE__ */ lucideGlyph(lucideMaximize2, 16);
const MinimiseGlyph = /* @__PURE__ */ lucideGlyph(lucideMinimize2, 16);

const TONES: Record<HeaderWellTone, string> = {
  light:
    'text-slate-700 hover:bg-slate-900/[0.07] active:bg-slate-900/[0.12] focus-visible:outline-brand-600 dark:focus-visible:outline-brand-400 dark:text-slate-200 dark:hover:bg-white/[0.1] dark:active:bg-white/[0.16]',
  dark: 'text-white hover:bg-white/20 active:bg-white/25 focus-visible:outline-white/70',
};

type HeaderMaximiseButtonProps = {
  /** Its name (and tooltip): what it does now ("Maximise Card", "Minimise Card", "Full Screen"). */
  label: string;
  onClick: (e: MouseEvent<HTMLButtonElement>) => void;
  /** A toggle's state: set, the button is `aria-pressed` and draws Minimise. Left out, it is a one-way action (a
   *  video's Full Screen, which the browser's own Escape leaves). */
  maximised?: boolean;
  /** Its tooltip; off where the glyph says it and the owner asked for none (a video's Full Screen). */
  tooltip?: boolean;
  /** The pill's tone; left out, the tone of the HeaderCloseWell it sits in. */
  tone?: HeaderWellTone;
};

export function HeaderMaximiseButton({
  label,
  onClick,
  maximised,
  tooltip = true,
  tone,
}: HeaderMaximiseButtonProps) {
  const wellTone = useHeaderWellTone();
  const button = (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={maximised}
      data-header-maximise=""
      data-header-well-button=""
      className={`flex size-11 shrink-0 cursor-pointer items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none ${TONES[tone ?? wellTone]}`}
    >
      {maximised ? <MinimiseGlyph aria-hidden /> : <MaximiseGlyph aria-hidden />}
    </button>
  );
  return tooltip ? <Tooltip label={label}>{button}</Tooltip> : button;
}
