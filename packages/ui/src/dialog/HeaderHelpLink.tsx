'use client';

import type { MouseEventHandler } from 'react';
import { HoverCard } from '../HoverCard';
import {
  useHeaderWellSize,
  useHeaderWellTone,
  type HeaderWellSize,
  type HeaderWellTone,
} from './header-well-tone';
import { HELP_HINT } from '../help-hint';
import { helpOpened } from './help-opened';

// Help's half of a header's Help and close pill (liveworkspace/docs/specs/022-interface-design/close-button.md "Help and
// the close, one well"): a `?` in a 44 px square, its lit shape the pill's left half. Alone (a header with Help and no
// close) the pill rounds it whole. Each app's help link draws this as its `header` look, so every app's is the same.
// In a dark pill (over a picture or a video) it takes the pill's tone, white on the dark well. In a compact panel
// header (close-button.md "In a compact panel header") it is the compact `?` instead: the 20 px ghost square of the
// header's reset and minimise, its tap area still 44 px on a touch screen (`touch-target`).

const TONES: Record<HeaderWellTone, string> = {
  light:
    'text-slate-700 hover:bg-slate-900/[0.07] active:bg-slate-900/[0.12] focus-visible:outline-brand-600 dark:focus-visible:outline-brand-400 dark:text-slate-200 dark:hover:bg-white/[0.1] dark:active:bg-white/[0.16]',
  dark: 'text-white hover:bg-white/20 active:bg-white/25 focus-visible:outline-white/70',
};

// The compact `?`, one look with a panel header's reset and minimise (MovablePanelHeader).
const COMPACT: Record<HeaderWellTone, string> = {
  light:
    'rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-brand-600 dark:focus-visible:outline-brand-400 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100',
  dark: 'rounded text-white/80 hover:bg-white/20 hover:text-white focus-visible:outline-white/70',
};

const SIZES: Record<HeaderWellSize, string> = {
  default: 'size-11 rounded-l-full text-[16px]',
  compact: 'relative touch-target size-5 text-[13px]',
};

type HeaderHelpLinkProps = {
  href: string;
  /** Its name, the article's ("Learn about Import"). Its tooltip is HELP_HINT, as every help icon's is. */
  title: string;
  /** What the article covers, for assistive technology. */
  description?: string;
  /** The app's telemetry for opening a help article; left out, the app's bound one (./help-opened). */
  onClick?: MouseEventHandler<HTMLAnchorElement>;
  /** The pill's tone; left out, the tone of the HeaderCloseWell it sits in. */
  tone?: HeaderWellTone;
  /** Its size; left out, the size of the HeaderCloseWell it sits in. */
  size?: HeaderWellSize;
};

export function HeaderHelpLink({
  href,
  title,
  description,
  onClick,
  tone,
  size,
}: HeaderHelpLinkProps) {
  const wellTone = useHeaderWellTone();
  const wellSize = useHeaderWellSize();
  const sized = size ?? wellSize;
  const toned = tone ?? wellTone;
  return (
    <HoverCard title={title} line={HELP_HINT} description={description}>
      <a
        href={href}
        target="_blank"
        rel="noreferrer noopener"
        onClick={onClick ?? (() => helpOpened(href))}
        aria-label={title}
        data-header-help=""
        className={`inline-flex shrink-0 items-center justify-center font-semibold leading-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none ${SIZES[sized]} ${sized === 'compact' ? COMPACT[toned] : TONES[toned]}`}
      >
        ?
      </a>
    </HoverCard>
  );
}
