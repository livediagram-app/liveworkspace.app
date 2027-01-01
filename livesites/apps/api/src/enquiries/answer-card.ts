// One card in a plan from an enquiry (docs/specs/013-workspace/automations.md "Steps of its own": Make a Card from the
// Answer), through liveplanner's internal door with livesites's key: made for the rule's author, who must still edit
// that plan whole, and made once however often it is asked for. And the same door's check, which makes none.
import type { AnswerCard } from '@livesites/design/automations';
import type { EnquiryAnswer } from '@livesites/api-schema/enquiries';
import type { StepOutcome } from '@liveworkspace/automations/room';
import { sha256Hex } from '@liveworkspace/automations/room';
import type { Env } from '../types';
import { cardTitle, visitorEmail } from './answers';

/** The longest liveplanner may take to make a card. */
const PLAN_TIMEOUT_MS = 15_000;

/** liveplanner's answer, or a status of our own when it isn't reached. */
async function askPlanner(
  env: Env,
  body: Record<string, unknown>,
): Promise<{ status: number; notChecked?: true }> {
  const key = env.LIVEPLANNER_KEY;
  if (!key || !env.LIVEPLANNER_API) {
    console.warn('[enquiries] plan not reached', { reason: 'no_key_or_binding' });
    return { status: 503 };
  }
  try {
    const res = await env.LIVEPLANNER_API.fetch(
      new Request('https://planner.internal/api/internal/site-contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(PLAN_TIMEOUT_MS),
      }),
    );
    if (res.status !== 503) return { status: res.status };
    const said = (await res.json().catch(() => null)) as { error?: unknown } | null;
    return said?.error === 'not_checked' ? { status: 503, notChecked: true } : { status: 503 };
  } catch (err) {
    console.warn('[enquiries] plan not reached', { reason: String(err) });
    return { status: 502 };
  }
}

/** Whether `person` can still edit the plan whole: null when liveplanner couldn't say. */
export async function planReachable(
  env: Env,
  step: AnswerCard,
  person: string,
  siteId: string,
): Promise<boolean | null> {
  const { status } = await askPlanner(env, {
    check: true,
    owner: person,
    planId: step.planId,
    typeId: step.cardTypeId,
    status: step.status,
    siteId,
  });
  return status === 200 ? true : status === 403 ? false : null;
}

const named = (step: AnswerCard): string => (step.planName ? `“${step.planName}”` : 'The plan');
const failed = (text: string): StepOutcome => ({ ok: false, text });

export async function makeCard(
  env: Env,
  step: AnswerCard,
  o: {
    /** The rule's author, or null for a closed account. */
    person: string | null;
    siteId: string;
    siteName: string;
    answers: readonly EnquiryAnswer[];
    /** The card's own key: the same one again makes none. */
    key: string;
  },
): Promise<StepOutcome> {
  if (!step.planId || !step.cardTypeId || !step.status)
    return failed('Pick the plan, its card type and its status');
  if (!o.person) return failed('Nobody is behind this rule now. Take it over and it runs as you.');
  const replyTo = visitorEmail(o.answers);
  const { status } = await askPlanner(env, {
    sendId: await sha256Hex(o.key),
    owner: o.person,
    planId: step.planId,
    typeId: step.cardTypeId,
    status: step.status,
    title: cardTitle(o.answers, o.siteName),
    description: o.answers.map((r) => `${r.label}: ${r.value}`).join('\n\n'),
    // Each answer by its label, for the card type's fields of the same names.
    answers: o.answers.map((r) => ({ label: r.label, value: r.value })),
    ...(replyTo ? { replyTo } : {}),
    siteId: o.siteId,
    siteName: o.siteName,
  });
  switch (status) {
    case 200:
    case 201:
      return { ok: true, text: `Made a card in ${named(step)}` };
    case 403:
      return failed(
        `${named(step)} can’t be reached: it is in the Trash, or the rule’s author can’t edit it`,
      );
    case 409:
      return failed(`${named(step)} has no such card type or status now`);
    case 413:
      return failed(`${named(step)} is full`);
    default:
      return failed(
        `Couldn’t reach ${named(step) === 'The plan' ? 'the plan' : named(step)}. Try again`,
      );
  }
}
