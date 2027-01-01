'use client';

import { lucideEllipsis } from '@liveworkspace/icons/lucide';
import { forwardRef, type KeyboardEvent, type MouseEvent } from 'react';
import { lucideGlyph } from '../icons/lucide-glyph';
import { Tooltip } from '../Tooltip';
import { useHeaderWellTone, type HeaderWellTone } from './header-well-tone';

// The ⋯ of a header's Help, ⋯ and close pill (liveworkspace/docs/specs/022-interface-design/close-button.md "The ⋯ menu,
// inside the pill"): the middle part, a 44 px square between the two hairlines, the 18 px ellipsis the weight of the X.
// Its lit shape is its part of the pill, square at both hairlines (HeaderCloseWell rounds the end that is the pill's
// when it has no Help or no close). It stays lit while its menu is open. The caller's menu anchors to it, so it
// forwards its ref; the menu itself is the app's own.

const DotsGlyph = /* @__PURE__ */ lucideGlyph(lucideEllipsis, 18);

const TONES: Record<HeaderWellTone, string> = {
  light:
    'text-slate-700 hover:bg-slate-900/[0.07] active:bg-slate-900/[0.12] aria-expanded:bg-slate-900/[0.12] focus-visible:outline-brand-600 dark:focus-visible:outline-brand-400 dark:text-slate-200 dark:hover:bg-white/[0.1] dark:active:bg-white/[0.16] dark:aria-expanded:bg-white/[0.16]',
  dark: 'text-white hover:bg-white/20 active:bg-white/25 aria-expanded:bg-white/25 focus-visible:outline-white/70',
};

type HeaderMenuButtonProps = {
  /** Its name and tooltip, what the menu holds ("More for WI-12"). */
  label: string;
  onClick: (e: MouseEvent<HTMLButtonElement>) => void;
  /** Down / Up Arrow open the menu, where the caller handles them. */
  onKeyDown?: (e: KeyboardEvent<HTMLButtonElement>) => void;
  /** Its menu is open: the part stays lit and its hairlines stay faded. */
  expanded?: boolean;
  /** The pill's tone; left out, the tone of the HeaderCloseWell it sits in. */
  tone?: HeaderWellTone;
};

export const HeaderMenuButton = forwardRef<HTMLButtonElement, HeaderMenuButtonProps>(
  function HeaderMenuButton({ label, onClick, onKeyDown, expanded = false, tone }, ref) {
    const wellTone = useHeaderWellTone();
    return (
      <Tooltip label={label}>
        <button
          ref={ref}
          type="button"
          onClick={onClick}
          onKeyDown={onKeyDown}
          aria-label={label}
          aria-haspopup="menu"
          aria-expanded={expanded}
          data-header-menu=""
          data-header-well-button=""
          className={`flex size-11 shrink-0 cursor-pointer items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none ${TONES[tone ?? wellTone]}`}
        >
          <DotsGlyph aria-hidden />
        </button>
      </Tooltip>
    );
  },
);
