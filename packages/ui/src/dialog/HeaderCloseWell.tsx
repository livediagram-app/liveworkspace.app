'use client';

import type { ReactNode } from 'react';
import { DialogCloseButton } from './DialogCloseButton';
import { useDialogInline } from './dialog-slot';
import {
  HeaderWellSizeContext,
  HeaderWellToneContext,
  type HeaderWellTone,
} from './header-well-tone';

// The one Help and close control at the right of every modal's, drawer's and tool panel's header
// (liveworkspace/docs/specs/022-interface-design/close-button.md "Help and the close, one well"): the close's well
// widened into a 44 px pill, Help (a HeaderHelpLink, through the app's help link) its left half, the X its right, a
// hairline between that fades while either half is lit. With Help alone it is a circle; with the close alone, the
// plain close (allowed only where the guard lists why). `tone="dark"` is the same pill over a picture or a video (the
// image viewer's bar): a white well, white halves and hairline, Help taking the tone from the pill. `size="compact"` is
// a compact panel header's Help alone (close-button.md "In a compact panel header"): no well, Help its 20 px `?`.

type HeaderCloseWellProps = HeaderCloseWellBase &
  (
    | { size?: 'default'; onClose?: () => void }
    /** A compact panel header's Help alone: a compact header has no close. */
    | { size: 'compact'; onClose?: never }
  );

type HeaderCloseWellBase = {
  /** The app's help link in its `header` look (or a HeaderHelpLink). */
  help?: ReactNode;
  /** The close's name, "Close" unless the header names what it closes. */
  closeLabel?: string;
  /** `dark` over a picture or a video; the default reads on white, slate and a tinted band, light and dark. */
  tone?: HeaderWellTone;
};

const WELL = 'flex h-11 shrink-0 items-center rounded-full';
const TONES = {
  light: {
    well: 'bg-slate-900/[0.055] dark:bg-white/[0.08]',
    hairline: 'bg-slate-900/10 dark:bg-white/15',
    close: 'grouped',
    alone: 'light',
  },
  dark: { well: 'bg-white/10', hairline: 'bg-white/25', close: 'grouped-dark', alone: 'dark' },
} as const;

export function HeaderCloseWell({
  help,
  onClose,
  closeLabel,
  tone = 'light',
  size = 'default',
}: HeaderCloseWellProps) {
  // Inside Tools neither shows: Tools' band backs out of the dialog, and Tools' own header carries Help.
  if (useDialogInline()) return null;
  const t = TONES[tone];
  if (size === 'compact')
    return help ? (
      <HeaderWellToneContext.Provider value={tone}>
        <HeaderWellSizeContext.Provider value="compact">
          <div data-header-close-well="" data-size="compact" className="flex shrink-0 items-center">
            {help}
          </div>
        </HeaderWellSizeContext.Provider>
      </HeaderWellToneContext.Provider>
    ) : null;
  if (!help)
    return onClose ? (
      <DialogCloseButton onClick={onClose} label={closeLabel} tone={t.alone} />
    ) : null;
  if (!onClose) {
    return (
      <HeaderWellToneContext.Provider value={tone}>
        <div
          data-header-close-well=""
          data-tone={tone}
          className={`${WELL} ${t.well} [&_[data-header-help]]:rounded-full`}
        >
          {help}
        </div>
      </HeaderWellToneContext.Provider>
    );
  }
  return (
    <HeaderWellToneContext.Provider value={tone}>
      <div data-header-close-well="" data-tone={tone} className={`group/well ${WELL} ${t.well}`}>
        {help}
        {/* The hairline steps aside while either half is hovered or pressed, so the lit half reads whole. */}
        <span
          aria-hidden
          className={`h-5 w-px ${t.hairline} transition-opacity duration-micro group-has-[:hover]/well:opacity-0 group-has-[:active]/well:opacity-0 motion-reduce:transition-none`}
        />
        <DialogCloseButton onClick={onClose} label={closeLabel} tone={t.close} />
      </div>
    </HeaderWellToneContext.Provider>
  );
}
