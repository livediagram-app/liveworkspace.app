// Finding a record in the open person's file. It happens here, on what the reader was already sent: nothing in a file is
// known to the search every app shares.
import { actionsIn } from '@livemanage/people';
import type { PersonDTO, RecordDTO } from '@livemanage/api-schema';
import { fullDay } from './dates';
import { newest } from './reading';

export type FoundRecord = {
  kind: RecordDTO['record']['kind'];
  id: string;
  name: string;
  when: string;
};

const wordsIn = ({ record }: RecordDTO): string => {
  switch (record.kind) {
    case 'catchup':
      return [
        'catchup',
        record.headline,
        ...record.themes,
        ...record.parts.flatMap((p) => [p.heading, p.text]),
        ...record.actions.map((a) => a.text),
      ].join(' ');
    case 'performance':
      return ['performance', record.title, record.text, ...record.themes].join(' ');
    case 'meeting':
      return ['meeting', record.title, record.text, ...actionsIn(record).map((a) => a.text)].join(
        ' ',
      );
    case 'journey':
      return [
        'journey',
        record.title,
        ...record.phases.flatMap((p) => [p.title, ...p.steps.flatMap((s) => [s.title, s.text])]),
      ].join(' ');
    case 'action':
      return `action ${record.actions[0].text}`;
    case 'comment':
      return `comment ${record.text}`;
  }
};

const nameOf = ({ record }: RecordDTO): string =>
  (record.kind === 'catchup'
    ? record.headline || 'Catchup'
    : record.kind === 'comment'
      ? record.text
      : record.kind === 'action'
        ? record.actions[0].text
        : record.title
  ).slice(0, 120);

export function findRecords(person: PersonDTO, query: string, most = 8): FoundRecord[] {
  const asked = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (asked.length === 0) return [];
  const found: FoundRecord[] = [];
  for (const row of newest(person.records)) {
    const words = `${wordsIn(row)} ${fullDay(row.record.date)}`.toLowerCase();
    if (!asked.every((word) => words.includes(word))) continue;
    found.push({
      kind: row.record.kind,
      id: row.id,
      name: nameOf(row),
      when: fullDay(row.record.date),
    });
    if (found.length === most) break;
  }
  return found;
}
