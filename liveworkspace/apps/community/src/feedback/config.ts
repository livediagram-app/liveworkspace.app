// Where feedback goes (liveworkspace/docs/specs/007-community/feedback.md "Sending"; blueprint feedback.md
// "Configuration"): the Feedback rule's Incoming Webhook address and secret, and what a screenshot needs, the media
// service key Community holds for it (media's MEDIA_KEY_COMMUNITY, which only uploads) and the plan owner it is
// stored for. The address and owner are plain vars in wrangler.toml (empty until set); the rule's secret is pasted
// at install and the media key is an internal service key each deploy tops up. Without the webhook there
// is nowhere to send, and every report answers 503; without the media pair a report with a screenshot does.
import type { Env } from '../env';

export type FeedbackConfig = {
  webhookUrl: string;
  secret: string;
  // The plan the webhook writes to, from its address (`/api/hooks/automations/<plan>/<rule>`): the screenshot's
  // document.
  planId: string;
  media: { key: string; owner: string } | null;
};

const HOOK_PATH = '/api/hooks/automations/';

/** The plan id an Incoming Webhook address names, or null when it is not one. */
export function planOfWebhook(address: string): string | null {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (!url.pathname.startsWith(HOOK_PATH)) return null;
  const [plan, rule, ...rest] = url.pathname.slice(HOOK_PATH.length).split('/');
  return plan && rule && rest.length === 0 ? plan : null;
}

/** The deployment's configuration, or null when the webhook's address or secret is missing or malformed. */
export function feedbackConfig(
  env: Pick<
    Env,
    | 'FEEDBACK_WEBHOOK_URL'
    | 'FEEDBACK_WEBHOOK_SECRET'
    | 'FEEDBACK_MEDIA_KEY'
    | 'FEEDBACK_MEDIA_OWNER'
  >,
): FeedbackConfig | null {
  const webhookUrl = env.FEEDBACK_WEBHOOK_URL?.trim() ?? '';
  const secret = env.FEEDBACK_WEBHOOK_SECRET?.trim() ?? '';
  const planId = planOfWebhook(webhookUrl);
  if (!planId || !secret) return null;
  const key = env.FEEDBACK_MEDIA_KEY?.trim() ?? '';
  const owner = env.FEEDBACK_MEDIA_OWNER?.trim() ?? '';
  return { webhookUrl, secret, planId, media: key && owner ? { key, owner } : null };
}
