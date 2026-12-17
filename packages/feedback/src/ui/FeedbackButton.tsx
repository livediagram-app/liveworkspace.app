'use client';

// The smiley that opens Send Feedback (liveworkspace/docs/specs/007-community/feedback.md "Where it is"): an icon alone,
// named in the footer's hover card (as Settings and the bell are) or the landing rail's tooltip, in every app's footer (the host's button classes) and under the light and dark switch
// on the landing pages (`look="rail"`). The window's code loads the first time the button is pointed at, focused or
// pressed, so a footer carries only the button.
import { Suspense, lazy, useEffect, useState } from 'react';
import { HoverCard, Tooltip, lucideGlyph } from '@liveworkspace/ui';
import { lucideSmile } from '@liveworkspace/icons/lucide';
import type { FeedbackApp } from '../index';
import type { FeedbackSender } from './FeedbackDialog';

const SmileIcon = lucideGlyph(lucideSmile, 16);

const loadDialog = () => import('./FeedbackDialog');
const FeedbackDialog = lazy(() => loadDialog().then((m) => ({ default: m.FeedbackDialog })));

// The landing rail's look: the Appearance switch's own (SiteAppearanceToggle `rail`).
const RAIL =
  'inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100';

const SIGNED_OUT: FeedbackSender = { email: null, getToken: async () => null };

export const FEEDBACK_LABEL = 'Send Feedback';
// The footer's hover card line, under its title, as Settings and the bell beside it have theirs.
export const FEEDBACK_DESCRIPTION = "Tell us what you like or what's in the way.";

export function FeedbackButton({
  app,
  sender = SIGNED_OUT,
  className,
  look,
  register,
}: {
  app: FeedbackApp;
  sender?: FeedbackSender;
  /** The footer cluster's button classes (CHROME_BTN); `look="rail"` draws the landing rail's instead. */
  className?: string;
  look?: 'rail';
  /** Hands another way in (a phone's Apps drawer) this window's opener while the button is mounted. */
  register?: (open: () => void) => () => void;
}) {
  const [open, setOpen] = useState(false);
  useEffect(
    () =>
      register?.(() => {
        void loadDialog();
        setOpen(true);
      }),
    [register],
  );
  const trigger = (
    <button
      type="button"
      aria-label={FEEDBACK_LABEL}
      aria-haspopup="dialog"
      data-feedback-button=""
      className={look === 'rail' ? RAIL : className}
      onPointerEnter={() => void loadDialog()}
      onFocus={() => void loadDialog()}
      onClick={() => setOpen(true)}
    >
      <SmileIcon />
    </button>
  );
  return (
    <>
      {look === 'rail' ? (
        <Tooltip label={FEEDBACK_LABEL} left>
          {trigger}
        </Tooltip>
      ) : (
        // The footer's hover card, titled and with its line, as Settings' and the bell's beside it.
        <HoverCard title={FEEDBACK_LABEL} description={FEEDBACK_DESCRIPTION}>
          {trigger}
        </HoverCard>
      )}
      {open ? (
        <Suspense fallback={null}>
          <FeedbackDialog app={app} sender={sender} onClose={() => setOpen(false)} />
        </Suspense>
      ) : null}
    </>
  );
}

// For a page that loads the button as its own chunk (`lazy(() => import('@liveworkspace/feedback/button'))`).
export default FeedbackButton;
