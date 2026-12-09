'use client';

// "Made with <app>" (liveworkspace/docs/specs/022-interface-design/made-with.md): the small link every surface a
// non-member sees carries (a form's page, a public roadmap, a share view, an embed), the words and the app's real logo
// (its mark and wordmark, the shared Brand), linking to the app's marketing site tagged as the badge's visit
// (`madeWithUrl`). Who sees it is each surface's call (the editors' `showsMadeWith`); this only draws it.

import { Brand, type BrandApp } from '@liveworkspace/brand';
import { madeWithUrl } from '@liveworkspace/sites/made-with';

export type MadeWithProps = {
  app: BrandApp;
  /** Opens the marketing site in a new tab: always from an embed, whose frame must stay on its host's page. */
  newTab?: boolean;
  /** `text`: quiet words on the page (a form's or roadmap's foot, an editor's bar). `pill`: on its own over a canvas
   *  (an embed's corner), the embed chrome's frosted pill. */
  variant?: 'text' | 'pill';
  /** The logo's size: `sm` under a page, `xs` in a line of small chrome. */
  size?: 'xs' | 'sm';
  /** Classes for "Made with" and the wordmark only, so a caller can leave the mark alone where room is short (an
   *  editor bar on a phone: `phone:hidden`). The link keeps its name either way. */
  wordsClassName?: string;
  className?: string;
};

const TEXT =
  'rounded-md text-[13px] text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100';
const PILL =
  'rounded-full bg-white/90 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 shadow-sm hover:bg-white hover:text-slate-900 dark:bg-slate-900/90 dark:text-slate-300 dark:hover:bg-slate-900 dark:hover:text-white';
// `touch-target`: a finger's 44px around it on a touch screen, where an editor bar draws the mark alone.
const FOCUS =
  'outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-brand-400 dark:focus-visible:ring-offset-slate-900';

export function MadeWith({
  app,
  newTab = false,
  variant = 'text',
  size = 'sm',
  wordsClassName = '',
  className = '',
}: MadeWithProps) {
  return (
    <a
      href={madeWithUrl(`${app}.app`)}
      {...(newTab ? { target: '_blank', rel: 'noopener' } : {})}
      aria-label={`Made with ${app}`}
      data-made-with={app}
      className={`relative touch-target inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap transition ${variant === 'pill' ? PILL : TEXT} ${FOCUS} ${className}`.trim()}
    >
      <span className={`text-optical-line ${wordsClassName}`.trim()}>Made with</span>
      <Brand app={app} size={size} wordmarkClassName={wordsClassName} />
    </a>
  );
}
