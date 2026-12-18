'use client';

import type { MouseEventHandler } from 'react';
import { HoverCard } from '../HoverCard';
import { useHeaderWellTone, type HeaderWellTone } from './header-well-tone';
import { helpOpened } from './help-opened';

// Help's half of a header's Help and close pill (liveworkspace/docs/specs/022-interface-design/close-button.md "Help and
// the close, one well"): a `?` in a 44 px square, its lit shape the pill's left half. Alone (a header with Help and no
// close) the pill rounds it whole. Each app's help link draws this as its `header` look, so every app's is the same.
// In a dark pill (over a picture or a video) it takes the pill's tone, white on the dark well.

const TONES: Record<HeaderWellTone, string> = {
  light:
    'text-slate-700 hover:bg-slate-900/[0.07] active:bg-slate-900/[0.12] focus-visible:outline-brand-600 dark:text-slate-200 dark:hover:bg-white/[0.1] dark:active:bg-white/[0.16]',
  dark: 'text-white hover:bg-white/20 active:bg-white/25 focus-visible:outline-white/70',
};

type HeaderHelpLinkProps = {
  href: string;
  /** Its name and the hover card's title, the article's ("Learn about Import"). */
  title: string;
  description?: string;
  /** The app's telemetry for opening a help article; left out, the app's bound one (./help-opened). */
  onClick?: MouseEventHandler<HTMLAnchorElement>;
  /** The pill's tone; left out, the tone of the HeaderCloseWell it sits in. */
  tone?: HeaderWellTone;
};

export function HeaderHelpLink({ href, title, description, onClick, tone }: HeaderHelpLinkProps) {
  const wellTone = useHeaderWellTone();
  return (
    <HoverCard title={title} description={description}>
      <a
        href={href}
        target="_blank"
        rel="noreferrer noopener"
        onClick={onClick ?? (() => helpOpened(href))}
        aria-label={title}
        data-header-help=""
        className={`inline-flex size-11 shrink-0 items-center justify-center rounded-l-full text-[16px] font-semibold leading-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none ${TONES[tone ?? wellTone]}`}
      >
        ?
      </a>
    </HoverCard>
  );
}
