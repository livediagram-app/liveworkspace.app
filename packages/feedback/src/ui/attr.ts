// The attribute every piece of Send Feedback's own UI wears, so a capture never holds the window or the overlay. On
// its own, so the button's entry (index.ts) never pulls the capture code into a page's first load.
export const FEEDBACK_UI_ATTR = 'data-feedback-ui';

// The window stays open while a capture is drawn (feedback.md "Capturing part of the screen"), so the shared dialog's
// layer around it (its dim and panel, portalled to the body) is Send Feedback's too.
const DIALOG_LAYER = '[data-dialog-backdrop]';

/** Send Feedback's own UI: an element wearing the attribute, or the dialog layer that holds one. */
export function isFeedbackUi(el: Element): boolean {
  return (
    el.hasAttribute(FEEDBACK_UI_ATTR) ||
    (el.matches(DIALOG_LAYER) && el.querySelector(`[${FEEDBACK_UI_ATTR}]`) !== null)
  );
}

/** Whether `el` is Send Feedback's own UI or inside it. */
export function inFeedbackUi(el: Element): boolean {
  if (el.closest(`[${FEEDBACK_UI_ATTR}]`)) return true;
  const layer = el.closest(DIALOG_LAYER);
  return layer !== null && isFeedbackUi(layer);
}
