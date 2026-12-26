// What the route forwards to the Feedback board's Incoming Webhook (liveworkspace/docs/specs/007-community/
// feedback.md "Sending"; liveplanner automations.md "Incoming Webhook"): the body, every value a string, cut to fit
// under the webhook's 16 KB, and its signature, HMAC-SHA256 over "<timestamp>.<body>" keyed with the rule's secret.
import { cutText } from '@liveworkspace/model-core/text-cut';
import { FEEDBACK_TITLE_MAX, FEEDBACK_WEBHOOK_BYTES_MAX } from './limits';
import type { Feedback } from './report';

/** The forwarded body: what the board's rule reads as `{{webhook.<name>}}`. */
export type FeedbackWebhookBody = {
  title: string;
  description: string;
  feeling: string;
  screenshot: string;
  email: string;
  app: string;
  page: string;
};

const ELLIPSIS = '…';

/** `text` cut to at most `max` characters, at the last space before the cut when there is one, with an ellipsis. */
export function cutAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  const room = Math.max(0, max - ELLIPSIS.length);
  const head = cutText(text, room);
  const space = head.lastIndexOf(' ');
  // A space too near the start would leave almost nothing: cut mid-word instead.
  const kept = space > room / 2 ? head.slice(0, space) : head;
  return `${kept.trimEnd()}${ELLIPSIS}`;
}

/** The card's title: the explanation's first line, cut at a word, or with no words "<Feeling> feedback from <app>". */
export function feedbackTitle(feedback: Pick<Feedback, 'text' | 'feeling' | 'app'>): string {
  const firstLine = feedback.text.split('\n', 1)[0]!.trim();
  if (firstLine) return cutAtWord(firstLine, FEEDBACK_TITLE_MAX);
  return `${feedback.feeling ?? 'Some'} feedback from ${feedback.app}`;
}

const bytesOf = (s: string) => new TextEncoder().encode(s).byteLength;

/**
 * The JSON the route forwards, with the screenshot's media id (or none). The description is cut, at a word, until the
 * whole body is within `max` bytes; each cut is proportional, so a few passes at most.
 */
export function webhookBody(
  feedback: Feedback,
  screenshotId: string | null,
  max = FEEDBACK_WEBHOOK_BYTES_MAX,
): string {
  const body: FeedbackWebhookBody = {
    title: feedbackTitle(feedback),
    description: feedback.text,
    feeling: feedback.feeling ?? '',
    screenshot: screenshotId ?? '',
    email: feedback.email ?? '',
    app: feedback.app,
    page: feedback.url,
  };
  let json = JSON.stringify(body);
  let size = bytesOf(json);
  while (size > max && body.description.length > 0) {
    const keep = Math.floor((body.description.length * max) / size) - 1;
    body.description = keep > ELLIPSIS.length ? cutAtWord(body.description, keep) : '';
    json = JSON.stringify(body);
    size = bytesOf(json);
  }
  return json;
}

const hex = (buf: ArrayBuffer) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

/** The headers that prove the call holds the rule's secret, for a body sent at `nowSeconds`. */
export async function signWebhook(
  secret: string,
  body: string,
  nowSeconds: number,
): Promise<Record<string, string>> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const timestamp = String(Math.floor(nowSeconds));
  const mac = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(`${timestamp}.${body}`),
  );
  return {
    'X-Liveworkspace-Timestamp': timestamp,
    'X-Liveplanner-Signature': `sha256=${hex(mac)}`,
  };
}
