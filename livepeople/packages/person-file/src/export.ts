// A person as a file to keep: the whole of it, to open again here, or their timeline to read.
import type { PersonDTO } from '@livepeople/api-schema';
import {
  actionsIn,
  type Action,
  byNewest,
  dayWithYear,
  stepDoneOn,
  writeFile,
  type PersonFile,
} from '@livepeople/people';

export const PERSON_FILE = {
  type: 'application/vnd.livepeople+json',
  ending: '.livepeople',
} as const;

/** Someone's file, from what the server sent. */
export const fileOf = (person: PersonDTO): PersonFile => ({
  name: person.name,
  details: person.details,
  records: person.records.map(({ id, addedAt, addedBy, record }) => ({
    id,
    addedAt,
    addedBy,
    record,
  })),
  reviews: person.reviews.map(({ version: _, ...review }) => review),
  reminders: person.reminders,
  files: person.files,
});

export const personFile = (person: PersonDTO): string => writeFile(fileOf(person));

/** The records by the day they are about, then by when they were written down. */
const newest = (person: PersonDTO) =>
  byNewest(
    person.records.map(({ record, addedAt }) => ({ record, date: record.date, addedAt })),
  ).map(({ record }) => record);

const agreed = (actions: readonly Action[]) =>
  actions
    .map(
      (a) => `- [${a.doneOn ? 'x' : ' '}] ${a.text}${a.due ? ` (due ${dayWithYear(a.due)})` : ''}`,
    )
    .join('\n');

/** The timeline in Markdown, newest first. It holds everything, as the file does. */
export function timelineText(person: PersonDTO): string {
  const { title, team, relation } = person.details;
  const about = [title, team, relation].filter(Boolean).join(', ');
  const parts = newest(person).map((record) => {
    const day = dayWithYear(record.date);
    switch (record.kind) {
      case 'catchup':
        return [
          `## ${day}: Catchup${record.draft ? ' (draft)' : ''}`,
          record.sentiment ? `Felt ${record.sentiment}` : '',
          record.headline,
          ...record.parts.map((p) => (p.heading ? `### ${p.heading}\n\n${p.text}` : p.text)),
          record.themes.length ? `Themes: ${record.themes.join(', ')}` : '',
          agreed(record.actions),
        ];
      case 'performance':
        return [
          `## ${day}: ${record.good ? 'Good' : 'Bad'} Performance`,
          record.title,
          record.text,
          record.themes.length ? `Themes: ${record.themes.join(', ')}` : '',
        ];
      case 'meeting':
        return [`## ${day}: Meeting`, record.title, record.text, agreed(actionsIn(record))];
      case 'journey':
        return [
          `## ${day}: Journey`,
          record.title,
          ...record.phases.flatMap((phase) => [
            `### ${phase.title}`,
            phase.steps
              .map((step) => `- [${stepDoneOn(record, step) ? 'x' : ' '}] ${step.title}`)
              .join('\n'),
          ]),
        ];
      case 'action':
        return [`## ${day}: Action`, agreed(record.actions)];
      case 'comment':
        return [`## ${day}: Comment`, record.text];
    }
  });
  return [`# ${person.name}`, about, ...parts.flat()].filter(Boolean).join('\n\n').concat('\n');
}
