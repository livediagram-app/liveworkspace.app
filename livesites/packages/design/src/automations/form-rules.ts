// A Contact form's own rule (docs/specs/040-publishing/enquiries.md "The form's rule", "The form's settings"): made
// with its places, found again by what it does, read as the places it sends to, and changed by a switch. One the
// switches can't show whole (a condition, an If / Else, a Wait, a second rule for the form) is listed and never
// written. Pure: the room makes a form's first rule with it, and the editor's settings read and write with it.

import { freeRuleName, type AutomationOutgoing } from '@liveworkspace/automations';
import { isCrossAppKind } from '@liveworkspace/automations/cross-app';
import type { ItemEmail, ItemIf, ItemPart, ItemRuleBody } from '@liveworkspace/automations/item';
import {
  ANSWER,
  ANSWER_ALL,
  ANSWER_CARD,
  CONTACT_ANSWERED,
  type AnswerCard,
  type AnswerCondition,
  type ContactAnswered,
} from './enquiries';

type Rule = Pick<ItemRuleBody, 'trigger' | 'conditions' | 'steps'>;
type Named = { id: string; name: string };

// ---- Steps -----------------------------------------------------------------------------------------------------------

/** An enquiry's email: every answer under its question, and replies to the visitor. */
export const answerEmail = (to: ItemEmail['to']): ItemEmail & ItemPart => ({
  kind: 'email',
  to,
  subject: 'New message from {{item.name}}',
  body: `{{${ANSWER_ALL}}}`,
  replyTo: 'visitor',
});
export const ownerEmail = (): ItemEmail & ItemPart => answerEmail({ owner: true });

export const answerCardStep = (to: Omit<AnswerCard, 'kind'>): AnswerCard & ItemPart => ({
  kind: ANSWER_CARD,
  planId: to.planId,
  ...(to.planName ? { planName: to.planName } : {}),
  cardTypeId: to.cardTypeId,
  status: to.status,
});

/** A message through a connection: Slack, Teams or the person's own tool. */
export const answerMessage = (
  via: AutomationOutgoing['via'],
  connection: { id: string; name?: string },
): AutomationOutgoing & ItemPart => ({
  kind: 'notify',
  via,
  webhook: connection.id,
  ...(connection.name ? { name: connection.name } : {}),
  text: `New message from {{item.name}}\n\n{{${ANSWER_ALL}}}`,
});

// ---- The rule --------------------------------------------------------------------------------------------------------

/** The form's rule. `page`: where the form is, as people name it, which names the rule. */
export const formRule = (
  form: { section: string; page: string },
  steps: ItemPart[],
  made: { timeZone: string; rules: readonly Named[] },
): ItemRuleBody => ({
  name: freeRuleName(`Enquiries from ${form.page}`, made.rules),
  trigger: {
    kind: CONTACT_ANSWERED,
    form: form.section,
    name: form.page,
  } satisfies ContactAnswered,
  conditions: [],
  steps,
  chain: false,
  timeZone: made.timeZone,
});

/** Whether a rule hears the form: its own, or any on the site. */
export const hearsForm = (rule: Pick<Rule, 'trigger'>, section: string): boolean =>
  rule.trigger.kind === CONTACT_ANSWERED &&
  (rule.trigger['form'] === undefined || rule.trigger['form'] === section);

// ---- Places ----------------------------------------------------------------------------------------------------------

/** Whether a step sends an answer somewhere. */
export const isPlace = (step: Pick<ItemPart, 'kind'>): boolean =>
  step.kind === 'email' ||
  step.kind === 'notify' ||
  step.kind === ANSWER_CARD ||
  isCrossAppKind(step.kind);

/** Where a step sends, whatever its words and wherever it stands in the rule. */
export function placeOf(step: ItemPart): string {
  if (step.kind === 'email') {
    const { to } = step as unknown as ItemEmail;
    return 'owner' in to
      ? 'email:owner'
      : 'person' in to
        ? `email:${to.person}`
        : 'addresses' in to
          ? 'email:addresses'
          : 'email:trigger';
  }
  if (step.kind === 'notify') return `notify:${String(step['webhook'])}`;
  if (step.kind === ANSWER_CARD) return `card:${String(step['planId'])}`;
  const target = step['target'] as { item?: unknown } | undefined;
  return `${step.kind}:${typeof target?.item === 'string' ? target.item : ''}`;
}

/** One place a rule sends answers to. `key`: known by where it is, numbered when a rule has it twice, and apart once a
 *  Wait is past: a reminder reaches someone who had the answer as it came. `at`: the step, as `2` or `1.then.0`.
 *  `when`: in an If / Else, which answers go there. */
export type Place = { key: string; at: string; step: ItemPart; when?: string };

const VIA = { slack: 'Slack', teams: 'Microsoft Teams', webhook: 'Your Own Tool' } as const;

/** A place by its name, as the window and the settings list it; never a person's own address but one typed in. */
export function placeLabel(step: ItemPart): string {
  if (step.kind === 'email') {
    const { to } = step as unknown as ItemEmail;
    return 'addresses' in to
      ? to.addresses.join(', ')
      : 'person' in to
        ? 'Someone’s Email'
        : 'The Owner’s Email';
  }
  if (step.kind === 'notify') {
    const { via, name } = step as unknown as AutomationOutgoing;
    return name || VIA[via];
  }
  if (step.kind === ANSWER_CARD) return (step as unknown as AnswerCard).planName ?? 'A Plan';
  const target = step['target'] as { title?: unknown } | undefined;
  return typeof target?.title === 'string' && target.title ? target.title : 'Another App';
}

const whenWords = (branch: ItemIf, held: boolean): string => {
  if (!held) return 'Everything else';
  const [only, more] = branch.conditions as unknown as AnswerCondition[];
  return only?.kind === ANSWER && !more && !only.not && only.op !== 'empty'
    ? `When it says “${only.text ?? ''}”`
    : 'When its conditions hold';
};

/** Every place the rule sends to, in its order, an If / Else's both ways. */
export function placesOf(rule: Pick<Rule, 'steps'>): Place[] {
  const seen = new Map<string, number>();
  const out: Place[] = [];
  let waited = false;
  const add = (step: ItemPart, at: string, when?: string) => {
    if (step.kind === 'wait') waited = true;
    if (!isPlace(step)) return;
    const base = `${waited ? 'later:' : ''}${placeOf(step)}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    out.push({ key: n === 1 ? base : `${base}#${n}`, at, step, ...(when ? { when } : {}) });
  };
  rule.steps.forEach((step, i) => {
    if (step.kind !== 'if') return add(step, String(i));
    const branch = step as unknown as ItemIf;
    for (const list of ['then', 'else'] as const)
      branch[list].forEach((s, j) =>
        add(s, `${i}.${list}.${j}`, whenWords(branch, list === 'then')),
      );
  });
  return out;
}

// Plain enough for the switches to show whole: every step a place, one after another, nothing asked.
const plain = (rule: Rule): boolean =>
  rule.conditions.length === 0 && rule.steps.every((s) => s.kind !== 'if' && isPlace(s));

// Sends nothing as the answer comes, only after a Wait: Follow Up if Nobody Has Replied.
const reminder = (rule: Rule): boolean => rule.steps[0]?.kind === 'wait';

/** What the form's settings show. `own`: the one rule they may write. `custom`: the person's own, listed only. */
export type FormRules<R> =
  | { kind: 'none' }
  | { kind: 'own'; rule: R; places: Place[] }
  | { kind: 'custom'; rule: R; rules: R[]; places: Place[] };

/** The rules that send a form's answers on, by what they do. */
export function formRulesOf<R extends Rule & { enabled?: boolean }>(
  rules: readonly R[],
  section: string,
): FormRules<R> {
  const heard = rules.filter((r) => hearsForm(r, section) && r.steps.length > 0);
  // One that is off beside one that is on is put away: what is on is what sends.
  const on = heard.filter((r) => r.enabled !== false);
  const held = on.length > 0 ? on : heard;
  // A reminder beside a rule that sends each answer on changes nothing of where answers go.
  const sends = held.filter((r) => !reminder(r));
  const live = sends.length > 0 ? sends : held;
  const [first] = live;
  if (!first) return { kind: 'none' };
  if (live.length === 1 && first.trigger['form'] === section && plain(first))
    return { kind: 'own', rule: first, places: placesOf(first) };
  return { kind: 'custom', rule: first, rules: [...live], places: live.flatMap(placesOf) };
}

// ---- Switches --------------------------------------------------------------------------------------------------------

/** The rule's steps with `step` its place of that kind: in place of the one at `key`, else last. */
export const withPlace = (
  steps: readonly ItemPart[],
  step: ItemPart,
  key: string | null = null,
): ItemPart[] => {
  const at = key === null ? undefined : placesOf({ steps: [...steps] }).find((p) => p.key === key);
  return at ? steps.map((s) => (s === at.step ? step : s)) : [...steps, step];
};

export const withoutPlace = (steps: readonly ItemPart[], key: string): ItemPart[] => {
  const at = placesOf({ steps: [...steps] }).find((p) => p.key === key);
  return at ? steps.filter((s) => s !== at.step) : [...steps];
};

/** What one answer spends of the owner's month: the rule's run, and one for each message through a connection. */
export const runsForAnswer = (places: readonly Place[]): { runs: number; messages: Place[] } => {
  const messages = places.filter((p) => p.step.kind === 'notify');
  return { runs: places.length === 0 ? 0 : 1 + messages.length, messages };
};
