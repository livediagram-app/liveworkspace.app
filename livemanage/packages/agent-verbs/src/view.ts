// Someone's file as an assistant reads it: plain fields, with the ids and versions a change needs.
import type { ActionDTO, PersonDTO, RecordDTO, ReviewDTO } from '@livemanage/api-schema';
import {
  actionsIn,
  holdsActions,
  byNewest,
  catchupStatus,
  dayOf,
  finishedCatchups,
  scaleOf,
  stepDoneOn,
  type Action,
  type PersonDetails,
  type RecordKind,
} from '@livemanage/people';
import type { OpContext } from './op';

export const personUrl = ({ host }: Pick<OpContext, 'host'>, id: string) => `${host}/person/${id}`;
export const today = ({ now }: Pick<OpContext, 'now'>) => dayOf(now());

/** Who an action is for, never whose account: them, you, or somebody else. */
export type For = 'them' | 'me' | 'someone else';
export const forWhom = ({ assignee }: Pick<Action, 'assignee'>, me: string | null): For =>
  assignee === null ? 'them' : assignee === me ? 'me' : 'someone else';

/** Your account, asked for only where an action has to be told apart from someone else's. */
export const accountOf = async ({ api }: OpContext) =>
  (await api.json<{ accountId: string }>('/tokens/current')).accountId;

export async function whoseActions(ctx: OpContext, records: readonly RecordDTO[]) {
  const given = records.some(({ record }) => actionsIn(record).some((a) => a.assignee !== null));
  return given ? accountOf(ctx) : null;
}

export function recordView(
  { id, version, addedAt, addedBy, record }: RecordDTO,
  me: string | null,
) {
  const added = {
    id,
    version,
    added: dayOf(addedAt),
    addedBy: addedBy.agent ? `${addedBy.agent}, for ${addedBy.name}` : addedBy.name,
  };
  if (!holdsActions(record)) return { ...added, ...record };
  const actions = actionsIn(record).map(({ assignee, sentTo: _, ...action }) => ({
    ...action,
    for: forWhom({ assignee }, me),
  }));
  return { ...added, ...record, actions };
}
export type RecordView = ReturnType<typeof recordView>;

export const reviewView = (
  { id, version, status, scale, content }: ReviewDTO,
  own: PersonDetails,
) => ({
  id,
  version,
  status,
  ...content,
  ratingMeans: content.rating ? (scaleOf({ scale }, own.scale)[content.rating - 1] ?? null) : null,
});
export type ReviewView = ReturnType<typeof reviewView>;

export type Window = {
  from?: string | undefined;
  to?: string | undefined;
  kinds?: readonly RecordKind[] | undefined;
  limit: number;
};

export function personView(
  person: PersonDTO,
  { from, to, kinds, limit }: Window,
  ctx: OpContext,
  me: string | null,
) {
  const { id, name, level, teamId, details, reviews, reminders, files } = person;
  const { style, scale, planned, actionsTo: _, ...about } = details;
  const wanted = byNewest(person.records.map((row) => ({ ...row, date: row.record.date }))).filter(
    ({ date, record }) =>
      (!from || date >= from) && (!to || date <= to) && (!kinds || kinds.includes(record.kind)),
  );
  return {
    id,
    name,
    url: personUrl(ctx, id),
    yourRole: level,
    inATeam: teamId !== null,
    details: about,
    ratingScale: scale,
    style,
    plannedCatchup: planned,
    catchups: catchupStatus({
      ...details,
      addedOn: dayOf(person.createdAt),
      catchups: finishedCatchups(person.records.map(({ record }) => record)).map(
        ({ date }) => date,
      ),
      today: today(ctx),
    }),
    reminders: reminders
      .filter((reminder) => reminder.doneOn === null)
      .map(({ id: reminderId, text }) => ({ id: reminderId, text })),
    files: files.map(({ id: fileId, app, itemId }) => ({ id: fileId, app, itemId })),
    reviews: reviews.map((review) => reviewView(review, details)),
    records: wanted.slice(0, limit).map((row) => recordView(row, me)),
    moreRecords: Math.max(0, wanted.length - limit),
  };
}
export type PersonView = ReturnType<typeof personView>;

export const actionView = ({ personId, personName, recordId, from, action, mine }: ActionDTO) => {
  const { id, text, due, doneOn, assignee } = action;
  const whose: For = mine ? 'me' : assignee === null ? 'them' : 'someone else';
  return {
    personId,
    person: personName,
    recordId,
    agreedOn: from,
    id,
    text,
    due,
    doneOn,
    for: whose,
  };
};
export type ActionView = ReturnType<typeof actionView>;

// ---------- As lines, for a terminal ----------

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const block = (words: string) => words.split('\n').map((line) => `  ${line}`);

export const actionLine = ({
  id,
  text,
  due,
  doneOn,
  for: whose,
}: Omit<ActionView, 'personId' | 'person' | 'recordId' | 'agreedOn'>) =>
  `[${doneOn ? 'x' : ' '}] ${text}${due ? `  due ${due}` : ''}  for ${whose}  ${id}`;

export function recordLines(row: RecordView): string[] {
  const head = [row.date, row.kind, row.id, `v${row.version}`, `by ${row.addedBy}`];
  switch (row.kind) {
    case 'catchup':
      return [
        [...head, ...(row.draft ? ['draft'] : []), ...(row.sentiment ? [row.sentiment] : [])].join(
          '  ',
        ),
        ...(row.headline ? [`  ${row.headline}`] : []),
        ...row.parts.flatMap((part) => [
          `  ${part.heading || 'Notes'}  ${part.id}${part.shared ? '  shared in the summary' : ''}`,
          ...block(part.text).map((line) => `  ${line}`),
        ]),
        ...(row.themes.length ? [`  Themes: ${row.themes.join(', ')}`] : []),
        ...row.actions.map((action) => `  ${actionLine(action)}`),
      ];
    case 'performance':
      return [
        [...head, row.good ? 'good' : 'bad'].join('  '),
        `  ${row.title}`,
        ...(row.text ? block(row.text) : []),
        ...(row.themes.length ? [`  Themes: ${row.themes.join(', ')}`] : []),
      ];
    case 'meeting':
      return [
        head.join('  '),
        `  ${row.title}`,
        ...(row.text ? block(row.text) : []),
        ...row.actions.map((action) => `  ${actionLine(action)}`),
      ];
    case 'journey':
      return [
        head.join('  '),
        `  ${row.title}`,
        ...row.phases.flatMap((phase) => [
          `  ${phase.title}  ${phase.id}`,
          ...phase.steps.map(
            (step) =>
              `    [${stepDoneOn(row, step) ? 'x' : ' '}] ${step.title}  ${step.id}${step.action ? `  action ${step.action}` : ''}`,
          ),
        ]),
      ];
    case 'action':
      return [head.join('  '), ...row.actions.map((action) => `  ${actionLine(action)}`)];
    case 'comment':
      return [head.join('  '), ...block(row.text)];
  }
}

export function reviewLines(review: ReviewView): string[] {
  const { id, version, status, title, start, end, rating, ratingMeans } = review;
  const text = (label: string, words: string) => (words ? [`  ${label}`, ...block(words)] : []);
  return [
    `${start} to ${end}  review  ${id}  v${version}  ${status}${title ? `  ${title}` : ''}`,
    ...(rating ? [`  Rating: ${rating}${ratingMeans ? ` (${ratingMeans})` : ''}`] : []),
    ...text('Strengths', review.strengths),
    ...text('Areas to Improve', review.improve),
    ...text('Goals for Next Period', review.goals),
    ...text('Summary', review.summary),
  ];
}

export function personLines(person: PersonView): string[] {
  const { title, team, relation } = person.details;
  return [
    person.name,
    ...[[title, team, relation].filter(Boolean).join(', ')].filter(Boolean),
    person.url,
    ...(person.plannedCatchup ? [`Next catchup: ${person.plannedCatchup.date}`] : []),
    ...(person.reminders.length
      ? ['', 'Bring up next time', ...person.reminders.map((r) => `  ${r.text}  ${r.id}`)]
      : []),
    ...(person.files.length
      ? ['', 'Files', ...person.files.map((f) => `  ${f.app}  ${f.itemId}  ${f.id}`)]
      : []),
    ...(person.reviews.length ? ['', ...person.reviews.flatMap(reviewLines)] : []),
    ...person.records.flatMap((row) => ['', ...recordLines(row)]),
    ...(person.moreRecords
      ? ['', `${count(person.moreRecords, 'more record')}: use --limit or --from`]
      : []),
  ];
}
