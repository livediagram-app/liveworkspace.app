'use client';

// The smiley that opens Send Feedback (liveworkspace/docs/specs/007-community/feedback.md "Where it is"): an icon alone,
// named in the shared tooltip, in every app's footer (the host's button classes) and under the light and dark switch
// on the landing pages (`look="rail"`). The window's code loads the first time the button is pointed at, focused or
// pressed, so a footer carries only the button.
import { Suspense, lazy, useState } from 'react';
import { Tooltip, lucideGlyph } from '@liveworkspace/ui';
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

export function FeedbackButton({
  app,
  sender = SIGNED_OUT,
  className,
  look,
}: {
  app: FeedbackApp;
  sender?: FeedbackSender;
  /** The footer cluster's button classes (CHROME_BTN); `look="rail"` draws the landing rail's instead. */
  className?: string;
  look?: 'rail';
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Tooltip label={FEEDBACK_LABEL} left={look === 'rail'}>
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
      </Tooltip>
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
