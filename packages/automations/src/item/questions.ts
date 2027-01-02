// What a template asks before it can be turned on (liveworkspace/docs/specs/018-automations/automations.md "A gallery
// that suggests"; blueprint item-engine.md "Templates and files"). A question is about one part of the template's rule
// and names the fields it fills, so its answer is those fields: an editor draws a control over the part, an agent sends
// the fields, and the rule is never in between two forms. Pure.

import { isObj, type Obj } from '../validate-read';
import { partAt, type TemplateStepLists } from '../templates';
import { itemStepLists, type ItemTemplate, type ItemTemplateItem } from './templates';
import type { ItemPart, ItemRuleBody } from './types';

/** One thing a template asks. */
export interface ItemQuestion {
  /** What an answer is given by. */
  id: string;
  /** Which control draws it: `days`, `channel`, or a kind of the app's own. */
  kind: string;
  /** As a person reads it: "Which channel?" */
  label: string;
  /** The part of the rule it is about: `trigger`, `conditions.0`, `steps.1`, `steps.0.then.0`, `steps.0.conditions.0`. */
  at: string;
  /** The fields of that part it fills. */
  sets: readonly string[];
  /** Left unanswered, the part it is about is left out of the rule. */
  optional?: true;
}

/** What a template needs set up before it can do anything: `connection`, `plan`, or a need of the app's own. */
export type ItemTemplateNeed = string;

// A question may be about what an If / Else asks, too.
const lists: TemplateStepLists<ItemPart> = (step, list) =>
  step.kind === 'if' && list === 'conditions'
    ? (step['conditions'] as ItemPart[])
    : itemStepLists(step, list);

const pathOf = (at: string): string[] => at.split('.');

/** The part a question is about, or undefined where the rule lacks it. */
export const questionPart = (body: ItemRuleBody, at: string): ItemPart | undefined =>
  partAt(body, at, lists) as ItemPart | undefined;

const swap = <T>(list: readonly T[], at: number, next: T | null): T[] =>
  list.flatMap((x, i) => (i !== at ? [x] : next === null ? [] : [next]));

/** `body` with the part at a path replaced, or (`null`) taken out; `body` itself where there is no such part. The
 *  trigger is never taken out. */
export function withPart(body: ItemRuleBody, at: string, next: ItemPart | null): ItemRuleBody {
  if (questionPart(body, at) === undefined) return body;
  const [head, a, list, inner] = pathOf(at);
  if (head === 'trigger') return next ? { ...body, trigger: next } : body;
  const i = Number(a);
  if (head === 'conditions') return { ...body, conditions: swap(body.conditions, i, next) };
  if (list === undefined) return { ...body, steps: swap(body.steps, i, next) };
  const step = body.steps[i]!;
  const held = { ...step, [list]: swap(step[list] as ItemPart[], Number(inner), next) };
  return { ...body, steps: swap(body.steps, i, held) };
}

// Nothing given yet: no words, nobody, no target picked.
const blank = (value: unknown): boolean =>
  typeof value === 'string'
    ? value.trim() === ''
    : Array.isArray(value)
      ? value.length === 0 || value.every(blank)
      : isObj(value) && ['person', 'item'].some((key) => value[key] === '');

/** Whether a question still has to be answered: one of its fields is there and empty. */
export function unanswered(
  body: ItemRuleBody,
  question: Pick<ItemQuestion, 'at' | 'sets'>,
): boolean {
  const part = questionPart(body, question.at);
  return part !== undefined && question.sets.some((field) => blank(part[field]));
}

/** The questions that must be answered before the rule can be turned on. */
export const leftToAnswer = (
  body: ItemRuleBody,
  questions: readonly ItemQuestion[] = [],
): ItemQuestion[] => questions.filter((q) => !q.optional && unanswered(body, q));

/** The rule as it is saved: what an optional question left empty is taken out, last first so a path still points at
 *  its part. */
export const withoutUnasked = (
  body: ItemRuleBody,
  questions: readonly ItemQuestion[] = [],
): ItemRuleBody =>
  questions
    .filter((q) => q.optional && unanswered(body, q))
    .sort((a, b) => b.at.localeCompare(a.at, 'en', { numeric: true }))
    .reduce((rule, q) => withPart(rule, q.at, null), body);

// ---- Answers as an agent gives them --------------------------------------------------------------------------------------

export type TemplateStart =
  { body: ItemRuleBody } | { refused: { question: string; message: string } };

const refused = (question: string, message: string): TemplateStart => ({
  refused: { question, message },
});

/** What a question takes, as an agent is told it: its fields, or the one field's value. */
export const answerShape = (q: Pick<ItemQuestion, 'sets'>): string =>
  q.sets.length === 1 ? q.sets[0]! : `{${q.sets.join(', ')}}`;

/** A template's rule with each answer set into the part it is about. An answer is an object of the question's fields,
 *  or, for a question of one field, that field's value. What a field may hold is the rule's own check. */
export function startTemplate(
  template: Pick<ItemTemplate, 'build' | 'questions' | 'follow'>,
  item: ItemTemplateItem,
  answers: Readonly<Record<string, unknown>> = {},
): TemplateStart {
  const questions = template.questions ?? [];
  let { body } = template.build(item);
  for (const [id, answer] of Object.entries(answers)) {
    const q = questions.find((one) => one.id === id);
    if (!q)
      return refused(
        id,
        questions.length > 0
          ? `it asks ${questions.map((one) => one.id).join(', ')}, and not ${id}`
          : `it asks nothing, so it takes no ${id}`,
      );
    const [only, ...more] = q.sets;
    const given: Obj | null =
      isObj(answer) && Object.keys(answer).every((key) => q.sets.includes(key))
        ? answer
        : more.length === 0
          ? { [only!]: answer }
          : null;
    if (!given) return refused(id, `${id} takes ${answerShape(q)}`);
    body = withPart(body, q.at, { ...questionPart(body, q.at)!, ...given });
  }
  body = template.follow?.(body, new Set(Object.keys(answers))) ?? body;
  const [left] = leftToAnswer(body, questions);
  return left
    ? refused(left.id, `answer ${left.id} (${left.label}): ${answerShape(left)}`)
    : { body: withoutUnasked(body, questions) };
}

// ---- Already on ------------------------------------------------------------------------------------------------------

type Held = Pick<ItemRuleBody, 'name' | 'trigger' | 'steps'> & { enabled?: boolean };

// A rule's steps by kind, an If / Else's both ways after it.
const kindsIn = (steps: readonly ItemPart[]): string[] =>
  steps.flatMap((s) => [
    s.kind,
    ...['then', 'else'].flatMap((list) => kindsIn((itemStepLists(s, list) as ItemPart[]) ?? [])),
  ]);

const FLOW: readonly string[] = ['wait', 'if'];

// Whether `rule` takes every step of `wanted`, in order; one that waits or branches does so only where the template does.
function takes(rule: readonly string[], wanted: readonly string[]): boolean {
  let at = 0;
  for (const kind of rule) if (kind === wanted[at]) at += 1;
  return at === wanted.length && FLOW.every((k) => !rule.includes(k) || wanted.includes(k));
}

/** The templates a rule that is on already does: by the template's name, or by what it does, where no other template
 *  does the same. */
export function templatesOn(
  templates: readonly Pick<ItemTemplate, 'id' | 'name' | 'build' | 'questions'>[],
  rules: readonly Held[],
  item: ItemTemplateItem,
): Set<string> {
  const shapes = templates.map((t) => {
    const body = withoutUnasked(t.build(item).body, t.questions);
    return { id: t.id, name: t.name, trigger: body.trigger.kind, steps: kindsIn(body.steps) };
  });
  const on = new Set<string>();
  for (const rule of rules) {
    if (rule.enabled === false) continue;
    const near = shapes.filter((s) => s.trigger === rule.trigger.kind);
    const named = near.find((s) => rule.name.startsWith(s.name));
    const held = kindsIn(rule.steps);
    const same = near.filter((s) => takes(held, s.steps));
    if (named) on.add(named.id);
    else if (same.length === 1) on.add(same[0]!.id);
  }
  return on;
}
