'use client';

// Send Feedback (liveworkspace/docs/specs/007-community/feedback.md "The window"): the illustrated header, How Do You
// Feel?, What's Happening?, Show Us, the reply switch and its email, then Cancel and Send Feedback. Capturing steps the
// window aside (closed, its state kept here) for the overlay, and for the moment the capture is drawn. Nothing closes
// it while it sends. Sent, it thanks them and names nothing behind it.
import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import {
  Button,
  Dialog,
  HeaderHelpLink,
  lucideGlyph,
  Switch,
  TextArea,
  TextInput,
} from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { feedbackHeroArt } from '@liveworkspace/ui/dialog-hero-art/feedback';
import { lucideCheck } from '@liveworkspace/icons/lucide';
import {
  FEEDBACK_EMAIL_MAX,
  FEEDBACK_TEXT_MAX,
  isFeedbackEmail,
  pageAddress,
  type Feeling,
  type FeedbackApp,
  type FeedbackInput,
} from '../index';
import { AreaPicker } from './AreaPicker';
import { CaptureField, type CaptureState } from './CaptureField';
import { captureRedacted, screenArea, type CaptureArea } from './capture';
import { FeelingPicker } from './FeelingPicker';
import { feedbackBase, sendFeedback, type SendOutcome } from './send';

/** Who is sending: an account's address (filled into the email, editable), or none. */
export type FeedbackSender = { email: string | null; getToken: () => Promise<string | null> };

type Phase = 'editing' | 'picking' | 'capturing' | 'sending' | 'sent';

// What each refusal says (feedback.md "The window").
export const REFUSED: Record<Exclude<SendOutcome, 'sent'>, string> = {
  rate_limited:
    "You've sent feedback a few times in a short while. Please wait a minute and try again.",
  unavailable: "Feedback can't be sent right now. Please try again later.",
  too_large: 'That screenshot is too large to send. Retake a smaller part, or remove it.',
  timed_out:
    'That took too long to send. What you wrote is still here: check your connection and try again.',
  failed: "We couldn't send your feedback. Please try again.",
};
export const TIMED_OUT_WITH_SCREENSHOT =
  'That took too long to send. What you wrote is still here: try again, or remove the screenshot first.';

// Two frames: the overlay's removal and the window's return have painted before the page is measured and drawn.
const afterPaint = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );

const CheckIcon = lucideGlyph(lucideCheck, 28);

const LABEL = 'text-[13px] font-semibold text-slate-900 dark:text-slate-100';
const MUTED = 'font-normal text-slate-600 dark:text-slate-400';
// Phones get 16px fields, so focusing one never zooms the page.
const FIELD_TYPE = 'max-sm:text-base';
const FOOTER_BUTTON = 'h-10 rounded-[10px] max-sm:h-12 max-sm:w-full max-sm:text-base';

export function FeedbackDialog({
  app,
  sender,
  onClose,
  base,
}: {
  app: FeedbackApp;
  sender: FeedbackSender;
  onClose: () => void;
  /** The Community service's base (`…/api/community`); feedbackBase() when absent. */
  base?: string;
}) {
  const titleId = useId();
  const feelId = useId();
  const textId = useId();
  const showId = useId();
  const replyId = useId();
  const emailId = useId();
  const [feeling, setFeeling] = useState<Feeling | null>(null);
  const [text, setText] = useState('');
  const [capture, setCapture] = useState<CaptureState>({ kind: 'none' });
  const [replyOn, setReplyOn] = useState(false);
  // Filled from the account each time the window opens (COM6).
  const [email, setEmail] = useState(sender.email ?? '');
  const [phase, setPhase] = useState<Phase>('editing');
  const [error, setError] = useState<string | null>(null);
  // A refusal is said under the email row, often below the body's fold: bring it into view so Send never looks dead.
  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [error]);
  const [emailTouched, setEmailTouched] = useState(false);

  const phaseRef = useRef(phase);
  useLayoutEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  const close = () => {
    if (phaseRef.current !== 'sending') onClose();
  };

  // The preview's URL is released once it is no longer shown.
  const keptUrl = capture.kind === 'kept' ? capture.capture.url : null;
  useEffect(
    () => () => {
      if (keptUrl) URL.revokeObjectURL(keptUrl);
    },
    [keptUrl],
  );

  const take = async (area: CaptureArea | 'screen') => {
    setCapture({ kind: 'taking' });
    setPhase('capturing');
    await afterPaint();
    const taken = await captureRedacted(area === 'screen' ? screenArea() : area);
    setCapture(taken ? { kind: 'kept', capture: taken } : { kind: 'none', failed: true });
    setPhase('editing');
  };

  const typedEmail = email.trim();
  const emailInvalid = replyOn && !isFeedbackEmail(typedEmail);
  const canSend = (feeling !== null || text.trim() !== '') && capture.kind !== 'taking';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSend || phase === 'sending') return;
    if (emailInvalid) {
      setEmailTouched(true);
      return;
    }
    setError(null);
    setPhase('sending');
    const input: FeedbackInput = {
      app,
      url: pageAddress(window.location.href),
      ...(feeling ? { feeling } : {}),
      ...(text.trim() ? { text: text.trim() } : {}),
      // Only while the switch is on (feedback.md "The window", 5).
      ...(replyOn ? { email: typedEmail.toLowerCase() } : {}),
      ...(capture.kind === 'kept' ? { screenshot: capture.capture.screenshot } : {}),
    };
    const token = await sender.getToken().catch(() => null);
    const outcome = await sendFeedback(base ?? feedbackBase(), input, token);
    if (outcome === 'sent') {
      setPhase('sent');
      return;
    }
    setError(
      outcome === 'timed_out' && input.screenshot ? TIMED_OUT_WITH_SCREENSHOT : REFUSED[outcome],
    );
    setPhase('editing');
  };

  if (phase === 'picking')
    return (
      <AreaPicker
        onUse={(area) => void take(area)}
        onWholeScreen={() => void take('screen')}
        onCancel={() => setPhase('editing')}
      />
    );

  return (
    // Back the moment an area is chosen, the preview's spinner showing while the capture is drawn: the drawing and
    // its measuring leave the window and its dim out (keepInDrawing, isFeedbackUi).
    <Dialog
      open
      onClose={close}
      titleId={titleId}
      size="lg"
      phoneSheet="tall"
      closeOnEscape={phase !== 'sending'}
    >
      <div data-feedback-ui="" className="contents">
        <HeroDialogHeader
          art={feedbackHeroArt}
          titleId={titleId}
          title="Send Feedback"
          subtitle="Tell us what you like or what's in the way."
          help={
            <HeaderHelpLink
              href="/help/troubleshooting/send-feedback/"
              title="Learn about sending feedback"
              description="A feeling, a few words, a capture, and getting a reply."
            />
          }
          onClose={close}
        />
        {/* One height in every state, so nothing jumps as a capture or the email opens (modal rules: steady height);
            on a phone the tall sheet's, the body filling what the header leaves. */}
        <div className="flex h-[min(40rem,80vh,calc(100dvh-8.5rem))] flex-col max-sm:h-auto max-sm:min-h-0 max-sm:flex-1">
          {phase === 'sent' ? (
            <div
              role="status"
              className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-10 pb-10 text-center max-sm:px-8"
            >
              <span className="flex size-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                <CheckIcon />
              </span>
              <h3 className="mt-1 text-xl font-semibold text-slate-900 dark:text-slate-100">
                Thanks, We've Got It
              </h3>
              <p className="max-w-[340px] text-sm leading-5 text-slate-600 dark:text-slate-300">
                Your feedback goes straight to the team.{' '}
                {replyOn
                  ? `We may reply to ${typedEmail.toLowerCase()}.`
                  : 'Thanks for taking the time.'}
              </p>
              <Button
                size="md"
                variant="primary"
                onClick={close}
                autoFocus
                className={`mt-3 px-5 ${FOOTER_BUTTON}`}
              >
                Done
              </Button>
            </div>
          ) : (
            <form
              onSubmit={(e) => void submit(e)}
              noValidate
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="flex min-h-0 flex-1 flex-col gap-[18px] overflow-y-auto px-6 pt-5 pb-5 max-sm:gap-4 max-sm:px-5 max-sm:pt-4">
                <div className="flex flex-col gap-2">
                  <span id={feelId} className={LABEL}>
                    How Do You Feel?
                  </span>
                  <FeelingPicker value={feeling} onChange={setFeeling} labelId={feelId} />
                </div>
                <div className="flex flex-col gap-2">
                  <label htmlFor={textId} className={LABEL}>
                    What's Happening?
                  </label>
                  <TextArea
                    id={textId}
                    value={text}
                    maxLength={FEEDBACK_TEXT_MAX}
                    rows={4}
                    placeholder="What were you doing, and what did you expect to happen?"
                    className={`h-24 shrink-0 resize-none rounded-[10px] ${FIELD_TYPE}`}
                    onChange={(e) => setText(e.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <span id={showId} className={LABEL}>
                    Show Us <span className={MUTED}>Optional</span>
                  </span>
                  <CaptureField
                    state={capture}
                    labelId={showId}
                    onCapture={() => setPhase('picking')}
                    onRemove={() => setCapture({ kind: 'none' })}
                  />
                </div>
                <div className="shrink-0 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                  <div className="relative flex min-h-14 items-center justify-between gap-4 py-2 pl-3.5 pr-2">
                    <span className="flex flex-col gap-0.5">
                      <span
                        id={replyId}
                        className="text-sm font-medium text-slate-900 max-sm:text-[15px] dark:text-slate-100"
                      >
                        You Can Reply to Me by Email
                      </span>
                      <span className="text-xs leading-4 text-slate-600 dark:text-slate-400">
                        We'll only use it to answer this feedback
                      </span>
                    </span>
                    <Switch
                      checked={replyOn}
                      onChange={setReplyOn}
                      labelledBy={replyId}
                      coversRow
                    />
                  </div>
                  {replyOn ? (
                    <div className="flex flex-col gap-1.5 border-t border-slate-200 px-3.5 pt-2.5 pb-3 dark:border-slate-700">
                      <label
                        htmlFor={emailId}
                        className="text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        Email Address
                        {sender.email ? <span className={MUTED}> from your account</span> : null}
                      </label>
                      <TextInput
                        id={emailId}
                        type="email"
                        autoComplete="email"
                        inputMode="email"
                        value={email}
                        maxLength={FEEDBACK_EMAIL_MAX}
                        placeholder="you@example.com"
                        invalid={emailTouched && emailInvalid}
                        hintId={emailTouched && emailInvalid ? `${emailId}-hint` : undefined}
                        className={`h-10 max-sm:h-11 ${FIELD_TYPE}`}
                        onChange={(e) => setEmail(e.target.value)}
                        onBlur={() => setEmailTouched(true)}
                      />
                      {emailTouched && emailInvalid ? (
                        <p
                          id={`${emailId}-hint`}
                          className="text-xs text-rose-700 dark:text-rose-400"
                        >
                          That doesn't look like an email address.
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
                {error ? (
                  <p
                    ref={errorRef}
                    role="alert"
                    className="text-sm text-rose-700 dark:text-rose-400"
                  >
                    {error}
                  </p>
                ) : null}
              </div>
              <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-100 px-6 py-4 max-sm:flex-col-reverse max-sm:items-stretch max-sm:gap-1 max-sm:px-5 max-sm:pt-3 max-sm:pb-4 dark:border-slate-800">
                <Button
                  size="md"
                  variant="secondary"
                  onClick={close}
                  disabled={phase === 'sending'}
                  className={`${FOOTER_BUTTON} max-sm:border-transparent`}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="md"
                  variant="primary"
                  disabled={!canSend}
                  busy={phase === 'sending'}
                  className={`min-w-[8.5rem] font-semibold ${FOOTER_BUTTON}`}
                >
                  {phase === 'sending' ? 'Sending…' : 'Send Feedback'}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </Dialog>
  );
}
