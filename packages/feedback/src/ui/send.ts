// Sending feedback (liveworkspace/docs/specs/007-community/feedback.md "Sending"): one request to the Community
// service, with the person's access token when signed in, and the outcome the window words. Nothing is kept in the
// browser: a report that fails stays in the window, to be sent again.
import { workspaceOriginFor } from '@liveworkspace/sites';
import { FEEDBACK_PATH, type FeedbackInput } from '../index';

/** How a send ended, as the window words it. */
export type SendOutcome = 'sent' | 'rate_limited' | 'unavailable' | 'too_large' | 'failed';

/** The Community service's base: the build's (`NEXT_PUBLIC_COMMUNITY_API`), else liveworkspace.app's as seen from this
 *  page (staging's from a staging app, the local site on a dev server, which forwards it). */
export function feedbackBase(named = process.env.NEXT_PUBLIC_COMMUNITY_API): string {
  if (named) return named;
  return `${workspaceOriginFor(window.location.host)}/api/community`;
}

export function outcomeOf(status: number): SendOutcome {
  if (status === 201) return 'sent';
  if (status === 429) return 'rate_limited';
  if (status === 503) return 'unavailable';
  if (status === 413) return 'too_large';
  return 'failed';
}

export async function sendFeedback(
  base: string,
  input: FeedbackInput,
  token: string | null,
): Promise<SendOutcome> {
  try {
    const res = await fetch(`${base}${FEEDBACK_PATH}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(input),
    });
    return outcomeOf(res.status);
  } catch {
    return 'failed';
  }
}
