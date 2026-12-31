// A person as a file to keep: the whole of it, to open again here, or their timeline to read.
import type { PersonDTO } from '@livepeople/api-schema';
import { writeFile } from '@livepeople/people';
import { fileOf } from '../offline/kept';
import { dayWithYear } from './dates';
import { newest } from './reading';

export const PERSON_FILE = {
  type: 'application/vnd.livepeople+json',
  ending: '.livepeople',
} as const;

export const personFile = (person: PersonDTO): string => writeFile(fileOf(person));

/** The timeline in Markdown, newest first. It holds everything, as the file does. */
export function timelineText(person: PersonDTO): string {
  const { title, team, relation } = person.details;
  const about = [title, team, relation].filter(Boolean).join(', ');
  const parts = newest(person.records).map(({ record }) => {
    const day = dayWithYear(record.date);
    switch (record.kind) {
      case 'catchup':
        return [
          `## ${day}: Catchup${record.draft ? ' (draft)' : ''}`,
          record.sentiment ? `Felt ${record.sentiment}` : '',
          record.headline,
          ...record.parts.map((p) => (p.heading ? `### ${p.heading}\n\n${p.text}` : p.text)),
          record.themes.length ? `Themes: ${record.themes.join(', ')}` : '',
          record.actions
            .map(
              (a) =>
                `- [${a.doneOn ? 'x' : ' '}] ${a.text}${a.due ? ` (due ${dayWithYear(a.due)})` : ''}`,
            )
            .join('\n'),
        ];
      case 'performance':
        return [
          `## ${day}: ${record.good ? 'Good' : 'Bad'} Performance`,
          record.title,
          record.text,
          record.themes.length ? `Themes: ${record.themes.join(', ')}` : '',
        ];
      case 'meeting':
        return [`## ${day}: Meeting`, record.title, record.text];
      case 'comment':
        return [`## ${day}: Comment`, record.text];
    }
  });
  return [`# ${person.name}`, about, ...parts.flat()].filter(Boolean).join('\n\n').concat('\n');
}
