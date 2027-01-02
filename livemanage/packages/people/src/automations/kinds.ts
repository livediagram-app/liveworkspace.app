// What a rule in a person's file can start on and do (livemanage/docs/specs/013-workspace/automations.md), on the
// platform's own rules engine. What a person has no use for is left out (tabs and comments), and so is every AI step: a file
// goes to AI only when someone presses for it (livemanage/docs/specs/014-ai/ai-help.md).
import {
  defineAction,
  defineEventTrigger,
  defineItemKinds,
  kindsOf,
  type ActionKind,
  type ItemKinds,
  type TriggerKind,
  type ValueKind,
} from '@liveworkspace/automations/item';
import { refuse } from '@liveworkspace/automations';

export const SUMMARY_STEP = 'email_summary';
const FINISHED = 'catchup_finished';
const CREATED = 'action_created';
const OVERDUE = 'action_overdue';

const trigger = (
  kind: string,
  name: string,
  line: string,
  said: (who: string) => string,
  time = false,
): TriggerKind =>
  defineEventTrigger({
    kind,
    name,
    line,
    group: time ? 'Time' : 'This Person',
    said,
    ...(time ? { personless: true as const } : {}),
  });

const TRIGGERS: readonly TriggerKind[] = [
  trigger(
    FINISHED,
    'Catchup Finished',
    'a catchup is finished',
    (who) => `${who} finished a catchup`,
  ),
  trigger(
    'performance_added',
    'Performance Added',
    'a good or bad performance entry is added',
    (who) => `${who} added a performance entry`,
  ),
  trigger(
    CREATED,
    'Action Agreed',
    'an action is agreed in a finished catchup',
    (who) => `${who} agreed an action`,
  ),
  trigger(
    OVERDUE,
    'Action Overdue',
    'an open action passes its due day, once for each',
    () => 'An action is overdue',
    true,
  ),
  trigger(
    'catchup_tomorrow',
    'Day Before a Catchup',
    'a planned catchup is tomorrow',
    () => 'A catchup is tomorrow',
    true,
  ),
  trigger(
    'review_ending',
    'Review Period Ends',
    'the period of an unfinished review ends',
    () => 'A review’s period ended',
    true,
  ),
];

const emailSummary = defineAction({
  kind: SUMMARY_STEP,
  name: 'Email Them a Summary',
  group: 'Tell People',
  line: 'emails this person the agreed actions and the parts marked to share, and nothing else',
  format: `{"kind":"${SUMMARY_STEP}"} (after ${FINISHED} only; emails this person the agreed actions and the parts marked to share)`,
  read: (_value, path, ctx) => {
    if (ctx.trigger.kind !== FINISHED)
      refuse(path, 'A summary can only be emailed after a finished catchup');
    return { kind: SUMMARY_STEP };
  },
  defaults: () => ({ kind: SUMMARY_STEP }),
  words: () => [{ chip: 'Email Them a Summary' }],
  needsPerson: true,
  would: () => 'Would email this person a summary of the catchup',
});

const value = (name: string, label: string): ValueKind => ({
  name,
  label,
  under: [CREATED, OVERDUE],
  fill: ({ event }) => String(event.data?.[name] ?? ''),
});
const VALUES = [value('action.text', 'Action'), value('action.due', 'Action Due Day')];

const INPUT = {
  itemWord: 'person',
  collab: false,
  tabTemplates: false,
  unavailableSteps: [
    {
      kind: 'ai',
      name: 'Summarise with AI',
      reason: 'A rule can’t give a person’s file to AI. Remove this step.',
    },
  ],
} as const;

const shared = defineItemKinds({ ...INPUT, unavailableSteps: [] });
const TRIGGERS_KEPT = new Set([
  'scheduled',
  'manual',
  'incoming_webhook',
  'snapshot_taken',
  'joined',
  'access_requested',
]);
const CONDITIONS_KEPT = new Set(['who', 'weekday']);
const VALUES_KEPT = new Set(['item.name', 'item.url']);

// What a rule sends outside the file is a person's to set up, never an assistant's or a script's: it could write a
// private note into the words. A token's rule may still email whoever keeps the file, or whoever started it.
const onlyByAPerson = (step: ActionKind): ActionKind =>
  step.kind === 'notify'
    ? { ...step, needsPerson: true, format: `${step.format} (only a person saves it)` }
    : step.kind === 'email'
      ? {
          ...step,
          needsPerson: (a) => !('owner' in emailTo(a) || 'trigger' in emailTo(a)),
          format: `${step.format} (only a person saves one to anyone but the owner or whoever started it)`,
        }
      : step;
const emailTo = (action: object): object => (action as { to?: object }).to ?? {};
const STEPS_KEPT = new Set(['take_snapshot', 'revert_snapshot', 'email', 'notify', 'wait', 'if']);

export const KINDS: ItemKinds = kindsOf(INPUT, {
  triggers: [...TRIGGERS, ...shared.triggers.filter((t) => TRIGGERS_KEPT.has(t.kind))],
  conditions: shared.conditions.filter((c) => CONDITIONS_KEPT.has(c.kind)),
  actions: [
    emailSummary,
    ...shared.actions.filter((a) => STEPS_KEPT.has(a.kind)).map(onlyByAPerson),
  ],
  values: [...VALUES, ...shared.values.filter((v) => VALUES_KEPT.has(v.name))],
});
