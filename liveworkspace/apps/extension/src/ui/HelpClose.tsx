// The Help and close pill at the right of every drawer's, sheet's and panel's header (extension.md "Accessibility and
// look"; liveworkspace/docs/specs/022-interface-design/close-button.md "Help and the close, one well"): the apps' own
// pill (@liveworkspace/ui HeaderCloseWell), drawn here with the extension's Tip because the apps' Tooltip and
// HoverCard portal to the page's body, which a content script's closed shadow root cannot style. Its classes are
// HeaderCloseWell's, HeaderHelpLink's and DialogCloseButton's `grouped` tone, so the two never read differently.
// It imports nothing from @liveworkspace/ui (its X is the overlay's small glyph), so the overlay can carry it without
// that index.
import { CloseIcon } from '../content/overlay/icons';
import { Tip } from './TipButton';
import { helpHref, type HelpArticle } from '../shared/help';

type Props = {
  /** The help centre section this surface explains. */
  help: HelpArticle;
  onClose: () => void;
  /** The close's name, "Close" unless the header names what it closes. */
  closeLabel?: string;
  /** Where the tooltips show; `bottom-end` at the window's right edge. */
  side?: 'top' | 'bottom' | 'bottom-end';
};

const HALF =
  'inline-flex size-11 shrink-0 items-center justify-center text-slate-700 transition-colors hover:bg-slate-900/[0.07] active:bg-slate-900/[0.12] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 motion-reduce:transition-none dark:text-slate-200 dark:hover:bg-white/[0.1] dark:active:bg-white/[0.16]';

export function HelpClose({ help, onClose, closeLabel = 'Close', side = 'bottom' }: Props) {
  return (
    <div
      data-header-close-well=""
      className="group/well flex h-11 shrink-0 items-center rounded-full bg-slate-900/[0.055] dark:bg-white/[0.08]"
    >
      <Tip label={help.title} side={side}>
        <a
          href={helpHref(help)}
          target="_blank"
          rel="noreferrer noopener"
          aria-label={help.title}
          data-header-help=""
          className={`${HALF} rounded-l-full text-[16px] leading-none font-semibold`}
        >
          ?
        </a>
      </Tip>
      {/* The hairline steps aside while either half is hovered or pressed, so the lit half reads whole. */}
      <span
        aria-hidden
        className="h-5 w-px bg-slate-900/10 transition-opacity duration-micro group-has-[:hover]/well:opacity-0 group-has-[:active]/well:opacity-0 motion-reduce:transition-none dark:bg-white/15"
      />
      <Tip label={closeLabel} side={side}>
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          data-dialog-close=""
          className={`${HALF} rounded-r-full`}
        >
          <CloseIcon size={18} />
        </button>
      </Tip>
    </div>
  );
}
