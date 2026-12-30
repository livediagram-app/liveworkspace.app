'use client';

import { Fragment, type ReactNode } from 'react';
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
// `menu` is the header's ⋯ menu (close-button.md "The ⋯ menu, inside the pill"), its trigger a HeaderMenuButton: the
// pill's middle part, between Help and the close, a hairline either side. `maximise` is the header's Maximise (a
// HeaderMaximiseButton, close-button.md "Maximise, inside the pill"): a middle part too, just before the close, so the
// pill reads `?`, ⋯, Maximise, X. Left out, both, the pill is exactly as before.

type HeaderCloseWellProps = HeaderCloseWellBase &
  (
    | {
        size?: 'default';
        onClose?: () => void;
        /** The header's ⋯ menu (its trigger a HeaderMenuButton), between Help and the close. */
        menu?: ReactNode;
        /** The header's Maximise (a HeaderMaximiseButton), between Help (or the ⋯) and the close. */
        maximise?: ReactNode;
      }
    /** A compact panel header's Help alone: a compact header has no close. */
    | { size: 'compact'; onClose?: never; menu?: never; maximise?: never }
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

// A hairline beside a middle part (the ⋯, Maximise): hidden while the part before it or after it is hovered or pressed, or is an open menu's
// trigger, so the lit part reads whole and the hairline beyond it stays.
const PART_HAIRLINE =
  'transition-opacity duration-micro motion-reduce:transition-none [:hover+&]:opacity-0 [:active+&]:opacity-0 [:has([aria-expanded=true])+&]:opacity-0 [&:has(+:hover)]:opacity-0 [&:has(+:active)]:opacity-0 [&:has(+*_[aria-expanded=true])]:opacity-0';

export function HeaderCloseWell(props: HeaderCloseWellProps) {
  const { help, onClose, closeLabel, tone = 'light', size = 'default' } = props;
  const menu = props.size === 'compact' ? undefined : props.menu;
  const maximise = props.size === 'compact' ? undefined : props.maximise;
  // Inside Tools neither shows: Tools' band backs out of the dialog, and Tools' own header carries Help. A ⋯ menu and
  // a Maximise stay, as the dialog's other controls do, each in a circle of its own.
  if (useDialogInline())
    return menu || maximise ? (
      <div
        data-header-close-well=""
        className="flex shrink-0 gap-2 [&_[data-header-well-button]]:rounded-full"
      >
        {menu}
        {maximise}
      </div>
    ) : null;
  const t = TONES[tone];
  if ((menu || maximise) && size === 'default') {
    const parts = [
      help ? { key: 'help', node: help } : null,
      menu ? { key: 'menu', node: menu } : null,
      maximise ? { key: 'maximise', node: maximise } : null,
      onClose
        ? {
            key: 'close',
            node: <DialogCloseButton onClick={onClose} label={closeLabel} tone={t.close} />,
          }
        : null,
    ].filter((p) => p !== null);
    // A middle part rounds the end of the pill it holds: the left with no Help, the right with no close.
    const partClass = (i: number) =>
      [
        'flex shrink-0',
        i === 0 && !help ? '[&_[data-header-well-button]]:rounded-l-full' : '',
        i === parts.length - 1 && !onClose ? '[&_[data-header-well-button]]:rounded-r-full' : '',
      ]
        .filter(Boolean)
        .join(' ');
    const pillClass = `${WELL} ${t.well}`;
    return (
      <HeaderWellToneContext.Provider value={tone}>
        <div
          data-header-close-well=""
          data-tone={tone}
          data-parts={parts.length}
          className={pillClass}
        >
          {parts.map((p, i) => (
            // Fragments, so each hairline is the parts' sibling and reads which of them is lit.
            <Fragment key={p.key}>
              {i > 0 ? (
                <span aria-hidden className={`h-5 w-px shrink-0 ${t.hairline} ${PART_HAIRLINE}`} />
              ) : null}
              <span data-header-well-part={p.key} className={partClass(i)}>
                {p.node}
              </span>
            </Fragment>
          ))}
        </div>
      </HeaderWellToneContext.Provider>
    );
  }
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
