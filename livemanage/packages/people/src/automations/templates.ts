// The ready-made rules a person's file offers (docs/specs/016-automations). Each is off until someone switches it on.
import type { ItemRuleBody, ItemTemplate } from '@liveworkspace/automations/item';
import { SUMMARY_STEP } from './kinds';

export const TEMPLATE_CATEGORIES = [
  { id: 'them', name: 'Keep Them in the Loop' },
  { id: 'me', name: 'Remind Me' },
] as const;
type Category = (typeof TEMPLATE_CATEGORIES)[number]['id'];
type Part = ItemRuleBody['trigger'];

const toOwner = (subject: string, body: string): Part => ({
  kind: 'email',
  to: { owner: true },
  subject,
  body,
});

const template = (
  id: string,
  category: Category,
  name: string,
  description: string,
  trigger: Part,
  step: Part,
): ItemTemplate<string, Category> => ({
  id,
  name,
  description,
  category,
  build: ({ timeZone }) => ({
    body: {
      name,
      trigger: structuredClone(trigger),
      conditions: [],
      steps: [structuredClone(step)],
      chain: false,
      timeZone,
    },
    picks: [],
  }),
});

export const PERSON_TEMPLATES: readonly ItemTemplate<string, Category>[] = [
  template(
    'summary-email',
    'them',
    'Email a Summary After Each Catchup',
    'When you finish a catchup, email them the actions you agreed and the topics you marked to share. Nothing else.',
    { kind: 'catchup_finished' },
    { kind: SUMMARY_STEP },
  ),
  template(
    'action-overdue',
    'me',
    'An Action Is Overdue',
    'The day after an action was due and is still open, email the owner which one.',
    { kind: 'action_overdue' },
    toOwner('An action is overdue', '{{action.text}} was due {{action.due}}.\n\n{{item.url}}'),
  ),
  template(
    'catchup-tomorrow',
    'me',
    'The Day Before a Catchup',
    'The morning before a planned catchup, email the owner a link to look back at the last one.',
    { kind: 'catchup_tomorrow' },
    toOwner('A catchup is tomorrow', 'Look back before you meet: {{item.url}}'),
  ),
  template(
    'review-ending',
    'me',
    'A Review Is Due',
    'When the period of an unfinished review ends, email the owner a link to finish it.',
    { kind: 'review_ending' },
    toOwner('A review period has ended', 'Finish the review: {{item.url}}'),
  ),
];
