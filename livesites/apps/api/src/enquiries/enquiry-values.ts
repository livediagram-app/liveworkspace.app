// What a rule reads of an enquiry as it runs (docs/specs/013-workspace/automations.md "Values of its own"), from the
// kept row; and the made-up one Test Rule reads, marked Test and kept nowhere.
import {
  ANSWER,
  ANSWER_ALL,
  ANSWER_EMAIL,
  ANSWER_FIELD,
  NOT_REPLIED,
  REPLIED,
} from '@livesites/design/automations';
import type { ContactField } from '@livesites/design/site';
import type { EnquiryAnswer } from '@livesites/api-schema/enquiries';
import type { ItemPart } from '@liveworkspace/automations/item';
import { everyAnswer, visitorEmail } from './answers';

export const TEST_ANSWER = 'Test';

/** An answer nobody sent, for Test Rule. */
export function testAnswers(fields: readonly ContactField[]): EnquiryAnswer[] {
  const asked: readonly ContactField[] = fields.length
    ? fields
    : [
        { id: 'name', label: 'Name', kind: 'text' },
        { id: 'email', label: 'Email', kind: 'email' },
        { id: 'message', label: 'Message', kind: 'textarea' },
      ];
  return asked.map((f) => ({
    id: f.id,
    label: f.label,
    kind: f.kind,
    value: f.kind === 'email' ? 'test@example.com' : `${TEST_ANSWER}: ${f.label}`,
  }));
}

/** The values the rule names, by name. */
export function enquiryValues(
  answers: readonly EnquiryAnswer[],
  replied: boolean,
  named: ReadonlySet<string>,
  conditions: readonly ItemPart[],
): Record<string, string> {
  const own: Record<string, string> = {
    [ANSWER_ALL]: everyAnswer(answers),
    [ANSWER_EMAIL]: visitorEmail(answers) ?? '',
  };
  const field = (id: string) => answers.find((a) => a.id === id)?.value ?? '';
  for (const name of named)
    if (name.startsWith(ANSWER_FIELD) && !(name in own))
      own[name] = field(name.slice(ANSWER_FIELD.length));
  for (const c of conditions) {
    if (c.kind === ANSWER && c['field'] !== 'all')
      own[`${ANSWER_FIELD}${String(c['field'])}`] = field(String(c['field']));
    if (c.kind === NOT_REPLIED) own[REPLIED] = replied ? '1' : '';
  }
  return own;
}
