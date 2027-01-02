// The records in a person's file: add, change and delete one (livemanage/docs/specs/006-person/records.md).
import { z } from 'zod';
import type { RecordDTO } from '@livemanage/api-schema';
import {
  actionsIn,
  readRecord as checkRecord,
  RECORD_KINDS,
  SENTIMENTS,
  type Action,
  type Catchup,
  type JourneyPhase,
  type JourneyStep,
  type NotePart,
  type PersonRecord,
  type RecordKind,
} from '@livemanage/people';
import { defineOp, pick, refuse, type OpContext } from '../op';
import { personPath, readPerson } from '../product';
import { accountOf, recordLines, recordView, today, whoseActions, type RecordView } from '../view';
import { day, done, personId, row, version, words } from './fields';

const parts = z
  .array(
    z.object({
      id: z
        .string()
        .optional()
        .describe('Changes the part with this id. Left out, it is a new part'),
      heading: z.string().optional(),
      text: z.string().optional(),
    }),
  )
  .describe(
    'Notes on a catchup, each a heading and text. They stay private: only a human marks one to share',
  );
const actions = z
  .array(
    z.object({
      id: z
        .string()
        .optional()
        .describe('Changes the action with this id. Left out, it is a new action'),
      text: z.string().optional(),
      due: day('When it is due').nullable().optional(),
      for: z
        .enum(['them', 'me'])
        .optional()
        .describe('Who does it: them, or you. Them if left out'),
    }),
  )
  .describe('What was agreed on a catchup');

const phases = z
  .array(
    z.object({
      id: z
        .string()
        .optional()
        .describe('Changes the phase with this id. Left out, it is a new one'),
      title: z.string().optional(),
      steps: z
        .array(
          z.object({
            id: z
              .string()
              .optional()
              .describe('Changes the step with this id. Left out, it is a new one'),
            title: z.string().optional(),
            text: z.string().optional().describe('One or two sentences on how'),
            done: z.boolean().optional(),
          }),
        )
        .optional(),
    }),
  )
  .describe('Journey: its phases in order, each with steps');

const fields = {
  date: day('The day it was').optional(),
  time: z.string().nullable().optional().describe('Catchup: when it started, such as 10:30'),
  minutes: z.number().int().nullable().optional().describe('Catchup: how long it was, in minutes'),
  draft: z
    .boolean()
    .optional()
    .describe('Catchup: true while it isn’t finished. A draft counts towards nothing'),
  sentiment: z.enum(SENTIMENTS).nullable().optional().describe('Catchup: how they were doing'),
  headline: z.string().optional().describe('Catchup: one line that sums it up'),
  parts: parts.optional(),
  phases: phases.optional(),
  actions: actions.optional(),
  themes: z
    .array(z.string())
    .optional()
    .describe('Catchup or performance: short topics, such as Workload. Replaces the ones there'),
  title: z.string().optional().describe('Performance, meeting or journey: what it is called'),
  good: z.boolean().optional().describe('Performance: whether it was good'),
  text: z.string().optional().describe('Performance, meeting or comment: the words'),
};
type Given = z.infer<z.ZodObject<typeof fields>> & {
  removeParts?: string[] | undefined;
  removeActions?: string[] | undefined;
};

const TAKES: Readonly<Record<RecordKind, readonly (keyof Given)[]>> = {
  catchup: [
    'date',
    'time',
    'minutes',
    'draft',
    'sentiment',
    'headline',
    'parts',
    'actions',
    'themes',
    'removeParts',
    'removeActions',
  ],
  performance: ['date', 'title', 'good', 'text', 'themes'],
  meeting: ['date', 'title', 'text', 'actions', 'removeActions'],
  comment: ['date', 'text'],
  journey: ['date', 'title', 'phases'],
  action: ['date', 'actions'],
};

const set = <T extends object>(fresh: T): Partial<T> =>
  Object.fromEntries(
    Object.entries(fresh).filter(([, value]) => value !== undefined),
  ) as Partial<T>;

/** The rows with each given one changed or added, and the removed ones gone. */
function merged<T extends { id: string }, G extends { id?: string | undefined }>(
  held: readonly T[],
  given: readonly G[],
  removed: readonly string[],
  what: string,
  make: (given: G, was: T | null) => T,
): T[] {
  const gone = new Set(removed.map((id) => pick(held, id, what).id));
  const changes = new Map(
    given.flatMap((g) => (g.id ? [[pick(held, g.id, what).id, g] as const] : [])),
  );
  return [
    ...held
      .filter((was) => !gone.has(was.id))
      .map((was) => (changes.has(was.id) ? make(changes.get(was.id)!, was) : was)),
    ...given.filter((g) => !g.id).map((g) => make(g, null)),
  ];
}

const newCatchup = (date: string): Catchup => ({
  kind: 'catchup',
  date,
  time: null,
  minutes: null,
  draft: false,
  sentiment: null,
  headline: '',
  parts: [],
  themes: [],
  actions: [],
});

/** A record's actions with what was given added, changed or taken out. */
const actionsFrom = (ctx: OpContext, was: readonly Action[], given: Given, me: string | null) =>
  merged<Action, NonNullable<Given['actions']>[number]>(
    was,
    given.actions ?? [],
    given.removeActions ?? [],
    'action',
    ({ text, due, for: whose }, old) => ({
      id: old?.id ?? ctx.newId(),
      text: text ?? old?.text ?? '',
      due: due === undefined ? (old?.due ?? null) : due,
      doneOn: old?.doneOn ?? null,
      ...(old?.sentTo ? { sentTo: old.sentTo } : {}),
      assignee: whose === undefined ? (old?.assignee ?? null) : whose === 'me' ? me : null,
    }),
  );

async function recordFrom(
  ctx: OpContext,
  kind: RecordKind,
  held: PersonRecord | null,
  given: Given,
): Promise<PersonRecord> {
  const wrong = Object.keys(set(given)).filter((key) => !TAKES[kind].includes(key as keyof Given));
  if (wrong.length)
    throw refuse(`A ${kind} has no ${wrong.join(' or ')}. It takes ${TAKES[kind].join(', ')}.`);
  const date = given.date ?? held?.date ?? today(ctx);
  let record: object;
  const me = given.actions?.some((action) => action.for === 'me') ? await accountOf(ctx) : null;
  if (kind === 'catchup') {
    const was = held?.kind === 'catchup' ? held : newCatchup(date);
    const { removeParts = [], removeActions: _, ...plain } = given;
    record = {
      ...was,
      ...set(plain),
      parts: merged<NotePart, NonNullable<Given['parts']>[number]>(
        was.parts,
        given.parts ?? [],
        removeParts,
        'part',
        ({ heading, text }, old) => ({
          id: old?.id ?? ctx.newId(),
          heading: heading ?? old?.heading ?? '',
          text: text ?? old?.text ?? '',
          shared: old?.shared ?? false,
        }),
      ),
      actions: actionsFrom(ctx, was.actions, given, me),
    };
  } else if (kind === 'meeting' || kind === 'action') {
    const { removeActions: _, ...plain } = given;
    record = {
      ...held,
      ...set(plain),
      kind,
      actions: actionsFrom(ctx, held ? actionsIn(held) : [], given, me),
    };
  } else if (kind === 'journey') {
    const was = held?.kind === 'journey' ? held : null;
    const { phases: changes = [], ...plain } = given;
    record = {
      actions: [],
      ...was,
      ...set(plain),
      kind,
      phases: merged<JourneyPhase, NonNullable<Given['phases']>[number]>(
        was?.phases ?? [],
        changes,
        [],
        'phase',
        ({ title, steps = [] }, old) => ({
          id: old?.id ?? ctx.newId(),
          title: title ?? old?.title ?? '',
          steps: merged<JourneyStep, (typeof steps)[number]>(
            old?.steps ?? [],
            steps,
            [],
            'step',
            (step, before) => {
              if (before?.action && step.done !== undefined)
                throw refuse('That step is an action now. Finish it with finish_action.');
              return {
                text: '',
                doneOn: null,
                action: null,
                ...before,
                id: before?.id ?? ctx.newId(),
                title: step.title ?? before?.title ?? '',
                ...(step.text === undefined ? {} : { text: step.text }),
                ...(step.done === undefined ? {} : { doneOn: step.done ? today(ctx) : null }),
              };
            },
          ),
        }),
      ),
    };
  } else record = { ...held, ...set(given), kind };
  const checked = checkRecord({ ...record, date });
  if (!checked.ok)
    throw refuse(`Check ${checked.why}: it is missing, or not something a ${kind} can hold.`);
  return checked.record;
}

const saved = {
  personId: words('Whose file it is in.'),
  record: row('The record as it is now, with its id and version.'),
};
const savedRecord = async (ctx: OpContext, id: string, record: RecordDTO) => ({
  personId: id,
  record: recordView(record, await whoseActions(ctx, [record])),
});

/** "Book the course by 2027-01-10" as an action. */
function actionWords(text: string, whose: 'them' | 'me') {
  const [, what, due] = /^(.*?)\s+by\s+(\d{4}-\d{2}-\d{2})$/.exec(text) ?? [];
  return { text: what ?? text, ...(due ? { due } : {}), for: whose };
}
/** "Workload: a long month" as a part. */
function partWords(text: string) {
  const [, heading, words_] = /^([^:\n]{1,80}):\s+([\s\S]+)$/.exec(text) ?? [];
  return heading ? { heading, text: words_! } : { text };
}
const list = (flag: unknown) => (flag as string[] | undefined) ?? [];

const instead = {
  drop: ['parts', 'actions'] as const,
  flags: {
    note: z
      .array(z.string())
      .optional()
      .describe('A note, once for each. "Heading: text" gives it a heading'),
    action: z
      .array(z.string())
      .optional()
      .describe('Something they will do, once for each. End with "by YYYY-MM-DD" for a due day'),
    myAction: z
      .array(z.string())
      .optional()
      .describe('Something you will do, written the same way'),
  },
  read: ({ note, action, myAction }: Record<string, unknown>) => {
    const notes = list(note).map(partWords);
    const agreed = [
      ...list(action).map((text) => actionWords(text, 'them')),
      ...list(myAction).map((text) => actionWords(text, 'me')),
    ];
    return {
      ...(notes.length ? { parts: notes } : {}),
      ...(agreed.length ? { actions: agreed } : {}),
    };
  },
};
const recordText = ({ record }: Record<string, unknown>) => recordLines(record as RecordView);
const recordId = ({ record }: Record<string, unknown>) => [(record as RecordView).id];

export const addRecord = defineOp({
  tool: 'add_record',
  verb: 'record.add',
  title: 'Add a record',
  description:
    'Add a catchup, a performance entry (good or bad), a meeting, a comment, a journey (phases of steps) or an action of its own (one in `actions`) to someone’s timeline. It is marked as added by you, for the person you work for. Read their last catchup and what to bring up first, with read_person. A finished catchup you add never sends the summary email.',
  behaviour: 'write',
  input: { personId, kind: z.enum(RECORD_KINDS).describe('What it is'), ...fields },
  output: saved,
  run: async (ctx, { personId: id, kind, ...given }) => {
    const record = await recordFrom(ctx, kind, null, given);
    const made = await ctx.api.json<RecordDTO>(personPath(id, 'records'), {
      method: 'POST',
      body: JSON.stringify({ id: ctx.newId(), record }),
    });
    return savedRecord(ctx, id, made);
  },
  cli: {
    positionals: ['person', 'kind'],
    called: { themes: 'theme' },
    examples: [
      'livemanage record add "Priya Nair" catchup --sentiment good --note "Course: wants to try public speaking" --action "Book it by 2027-01-10"',
      'livemanage record add "Priya Nair" performance --good --title "Led the launch"',
    ],
    prints: 'the record, with its id and version',
    text: recordText,
    quiet: recordId,
    instead: { ...instead, drop: [...instead.drop] },
  },
});

export const changeRecord = defineOp({
  tool: 'change_record',
  verb: 'record.set',
  title: 'Change a record',
  description:
    'Change what you name in one record and leave the rest. A part or action with an id changes that one; without, it is added. The kind can’t change.',
  behaviour: 'destructive',
  input: {
    personId,
    recordId: z.string().describe('The record’s id'),
    version,
    ...fields,
    removeParts: z.array(z.string()).optional().describe('Catchup: ids of notes to remove'),
    removeActions: z.array(z.string()).optional().describe('Catchup: ids of actions to remove'),
  },
  output: saved,
  run: async (ctx, { personId: id, recordId: ref, version: read, ...given }) => {
    const { records } = await readPerson(ctx.api, id);
    const held = pick(records, ref, 'record');
    const record = await recordFrom(ctx, held.record.kind, held.record, given);
    const now = await ctx.api.json<RecordDTO>(personPath(id, 'records', held.id), {
      method: 'PUT',
      body: JSON.stringify({ version: read, record }),
    });
    return savedRecord(ctx, id, now);
  },
  cli: {
    positionals: ['person', 'recordId'],
    called: {
      themes: 'theme',
      removeParts: 'removeNote',
      removeActions: 'removeAction',
    },
    examples: [
      'livemanage record set "Priya Nair" 9c2e --version-read 3 --headline "Ready for more"',
      'livemanage record set "Priya Nair" 9c2e --version-read 3 --action "Send the deck by 2027-01-08"',
    ],
    prints: 'the record, with its new version',
    text: recordText,
    quiet: recordId,
    instead: {
      drop: [...instead.drop, 'version'],
      flags: {
        versionRead: z.coerce.number().int().describe('The version person view printed, as v3'),
        ...instead.flags,
      },
      read: ({ versionRead, ...flags }) => ({ version: versionRead, ...instead.read(flags) }),
    },
  },
});

export const deleteRecord = defineOp({
  tool: 'delete_record',
  verb: 'record.rm',
  title: 'Delete a record',
  description:
    'Delete one record for good, with its notes and actions. Only going back to a snapshot brings it back. Confirm with the user first.',
  behaviour: 'destructive',
  input: { personId, recordId: z.string().describe('The record’s id') },
  output: { deleted: done, recordId: words('Its id.') },
  run: async ({ api }, { personId: id, recordId: ref }) => {
    const held = pick((await readPerson(api, id)).records, ref, 'record');
    await api.text(personPath(id, 'records', held.id), { method: 'DELETE' });
    return { deleted: true, recordId: held.id };
  },
  cli: {
    positionals: ['person', 'recordId'],
    examples: [
      'livemanage record rm "Priya Nair" 9c2e',
      'livemanage record rm "Priya Nair" 9c2e --json',
    ],
    prints: 'the id of what was deleted',
    text: ({ recordId: id }) => [`deleted  ${String(id)}`],
  },
});
