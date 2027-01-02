// What a visitor wrote, read as people read it (docs/specs/040-publishing/enquiries.md): the answers under their
// questions, who wrote, where a reply goes and what a card made of it is called. Pure.
import type { HostContact } from '@livesites/design/site';
import type { EnquiryAnswer } from '@livesites/api-schema/enquiries';

const ANSWER_MAX = 10_000;
const TITLE_MAX = 200;
const START_MAX = 140;
const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

/** The answers in the form's field order, with their labels: only the fields the build names, each capped. */
export function labelledAnswers(
  contact: Pick<HostContact, 'fields'>,
  answers: Record<string, unknown>,
): EnquiryAnswer[] {
  return contact.fields.flatMap((f) => {
    const v = answers[f.id];
    const value = typeof v === 'string' ? v.trim().slice(0, ANSWER_MAX) : '';
    return value ? [{ id: f.id, label: f.label, kind: f.kind, value }] : [];
  });
}

type Rows = readonly Pick<EnquiryAnswer, 'label' | 'kind' | 'value'>[];

/** The visitor's address, from the form's first email field, when it reads as one. */
export function visitorEmail(rows: Rows): string | null {
  const email = rows.find((r) => r.kind === 'email')?.value ?? '';
  return EMAIL.test(email) && email.length <= 254 ? email : null;
}

const oneLine = (text: string, max: number): string => {
  const line = text
    .slice(0, max * 4)
    .split(/\s+/)
    .filter(Boolean)
    .join(' ');
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line;
};

const nameOf = (rows: Rows) => rows.find((r) => /\bnames?\b/i.test(r.label));

/** A card's title: the answer to a field named like a name, else the first one, on one line and capped. */
export const cardTitle = (rows: Rows, siteName: string): string =>
  oneLine((nameOf(rows) ?? rows[0])?.value ?? '', TITLE_MAX) || `Message from ${siteName}`;

/** Who wrote, for the list: their name, else their address, else how the answer starts. */
export const writerOf = (rows: Rows): string =>
  oneLine(nameOf(rows)?.value ?? '', 80) ||
  visitorEmail(rows) ||
  oneLine(rows[0]?.value ?? '', 80) ||
  'Someone';

/** How it starts: its longest box, which is the message. */
export function startOf(rows: Rows): string {
  const said = rows.filter((r) => r.kind !== 'email' && r !== nameOf(rows));
  const message = said.find((r) => r.kind === 'textarea') ?? said.at(-1) ?? rows[0];
  return oneLine(message?.value ?? '', START_MAX);
}

/** Every answer under its question, as an email's or a message's text. */
export const everyAnswer = (rows: Rows): string =>
  rows.map((r) => `${r.label}: ${r.value}`).join('\n\n');
