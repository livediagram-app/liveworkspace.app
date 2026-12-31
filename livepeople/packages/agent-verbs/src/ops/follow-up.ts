// What happens between catchups: actions, reminders, the summary and connected files.
import { z } from 'zod';
import type { ActionDTO, SummaryPreview } from '@livepeople/api-schema';
import { CONNECTED_APPS, type Action, type Reminder } from '@livepeople/people';
import { defineOp, pick, refuse } from '../op';
import { personPath, readPerson } from '../product';
import {
  actionLine,
  actionView,
  recordLines,
  recordView,
  today,
  type ActionView,
  type RecordView,
  whoseActions,
} from '../view';
import { day, done, personId, row, rows, words } from './fields';

export const listActions = defineOp({
  tool: 'list_actions',
  verb: 'action.ls',
  title: 'List actions',
  description:
    'Every action agreed in a finished catchup, soonest due first, for one person or everyone you can open. status "open" is what is still to do; compare due with today for what is overdue.',
  behaviour: 'read',
  input: {
    personId: personId.optional(),
    status: z.enum(['open', 'done', 'all']).optional().describe('open if left out'),
    overdue: z.boolean().optional().describe('Only open actions past their due day'),
    mine: z.boolean().optional().describe('Only the ones you are to do'),
  },
  output: {
    actions: rows('Each action, who it is about, who it is for, and the catchup it came from.'),
    partial: z.boolean().describe('True when some people could not be read, so there may be more.'),
  },
  run: async (ctx, { personId: id, status = 'open', overdue, mine }) => {
    const now = today(ctx);
    const asked = new URLSearchParams({ status, today: now, ...(id ? { person: id } : {}) });
    const { actions, partial } = await ctx.api.json<{ actions: ActionDTO[]; partial: boolean }>(
      `/actions?${asked}`,
    );
    return {
      actions: actions
        .map(actionView)
        .filter(
          (a) =>
            (!overdue || (!a.doneOn && a.due !== null && a.due < now)) && (!mine || a.for === 'me'),
        ),
      partial,
    };
  },
  cli: {
    positionals: ['person'],
    examples: ['livepeople action ls --overdue', 'livepeople action ls "Priya Nair" --status all'],
    prints: 'a line for each: whether it is done, what it is, due, who for, id',
    text: ({ actions, partial }) => [
      ...(actions as ActionView[]).map((a) => `${actionLine(a)}  ${a.person}`),
      ...(partial ? ['Some people could not be read, so there may be more.'] : []),
    ],
    quiet: ({ actions }) => (actions as ActionView[]).map(({ id }) => id),
  },
});

export const finishAction = defineOp({
  tool: 'finish_action',
  verb: 'action.done',
  title: 'Finish an action',
  description: 'Tick an action as done, or with done false, open it again.',
  behaviour: 'write',
  idempotent: true,
  input: {
    personId,
    action: z.string().describe('The action’s id, or its exact words'),
    done: z.boolean().optional().describe('false opens it again'),
    on: day('The day it was done, today if left out').optional(),
  },
  output: {
    personId: words('Whose file it is in.'),
    record: row('The catchup it is in, as it is now.'),
  },
  run: async (ctx, { personId: id, action, done: finished = true, on }) => {
    const { records } = await readPerson(ctx.api, id);
    const all = records.flatMap(({ id: recordId, record }) =>
      record.kind === 'catchup' ? record.actions.map((a) => ({ ...a, recordId })) : [],
    );
    const found = pick<Action & { recordId: string }>(all, action, 'action', ({ text }) => text);
    const doneOn = finished ? (on ?? today(ctx)) : null;
    const now = await ctx.api.json<Parameters<typeof recordView>[0]>(
      personPath(id, 'records', found.recordId, 'actions', found.id),
      { method: 'PUT', body: JSON.stringify({ doneOn }) },
    );
    return { personId: id, record: recordView(now, await whoseActions(ctx, [now])) };
  },
  cli: {
    positionals: ['person', 'action'],
    examples: [
      'livepeople action done "Priya Nair" 77ab',
      'livepeople action done "Priya Nair" "Book it" --no-done',
    ],
    prints: 'the catchup it is in',
    text: ({ record }) => recordLines(record as RecordView),
  },
});

const refs = (what: string) => z.array(z.string()).optional().describe(what);

export const changeReminders = defineOp({
  tool: 'change_reminders',
  verb: 'reminder.set',
  title: 'Change what to bring up next time',
  description:
    'Add reminders for someone’s next catchup, tick them, open them again, leave one for the catchup after the draft that is open, or remove them. A reminder comes up in every catchup until it is ticked. Name one by its id or its exact words.',
  behaviour: 'destructive',
  input: {
    personId,
    add: refs('New ones, in words'),
    tick: refs('Brought up: done'),
    untick: refs('To bring up again'),
    later: refs('Not in the catchup being written: in the one after'),
    remove: refs('To remove'),
  },
  output: { reminders: rows('What there is to bring up now.') },
  run: async (ctx, { personId: id, add = [], tick = [], untick = [], later = [], remove = [] }) => {
    if (![add, tick, untick, later, remove].some((asked) => asked.length))
      throw refuse('Say what to add, tick, untick, leave for later or remove.');
    const { reminders, records } = await readPerson(ctx.api, id);
    const draft = records.find(({ record }) => record.kind === 'catchup' && record.draft);
    if (later.length && !draft)
      throw refuse(
        'No catchup is being written, so there is none to leave it out of. It will come up in the next one.',
      );
    const at = (given: string) => pick(reminders, given, 'reminder', ({ text }) => text);
    const put = (reminder: Reminder) => ({
      method: 'PUT',
      path: personPath(id, 'reminders', reminder.id),
      body: reminder as object,
    });
    // Each is looked up before any is sent, so a wrong name changes nothing.
    const changes = [
      ...tick.map(at).map((r) => put({ ...r, doneOn: today(ctx) })),
      ...untick.map(at).map((r) => put({ ...r, doneOn: null })),
      ...later.map(at).map((r) => put({ ...r, after: draft!.id })),
      ...remove.map(at).map((r) => ({
        method: 'DELETE',
        path: personPath(id, 'reminders', r.id),
        body: undefined,
      })),
      ...add.map((text) => ({
        method: 'POST',
        path: personPath(id, 'reminders'),
        body: { id: ctx.newId(), text },
      })),
    ];
    for (const { method, path, body } of changes)
      await ctx.api.text(path, { method, ...(body ? { body: JSON.stringify(body) } : {}) });
    const now = await readPerson(ctx.api, id);
    return {
      reminders: now.reminders
        .filter(({ doneOn }) => doneOn === null)
        .map(({ id: reminderId, text, after }) => ({
          id: reminderId,
          text,
          leftForLater: after !== null && after === draft?.id,
        })),
    };
  },
  cli: {
    positionals: ['person'],
    examples: [
      'livepeople reminder set "Priya Nair" --add "Ask about the course"',
      'livepeople reminder set "Priya Nair" --tick 5d1f --remove "Old one"',
    ],
    prints: 'what there is to bring up now, with ids',
    text: ({ reminders }) =>
      (reminders as { id: string; text: string }[]).map(({ id, text }) => `${text}  ${id}`),
  },
});

const WHY: Readonly<Record<Extract<SummaryPreview, { ok: false }>['why'], string>> = {
  draft: 'This catchup is a draft, so it has no summary yet.',
  no_email: 'This person has no email address, so no summary can be sent.',
  nothing_to_send: 'There is nothing to send: no actions, and no part a human marked to share.',
};

export const previewSummary = defineOp({
  tool: 'preview_summary',
  verb: 'summary.view',
  title: 'Preview the summary email',
  description:
    'What a catchup’s summary email would say to the person. It holds only the agreed actions and the parts a human marked to share. This sends nothing, and no tool can: a human sets it up in livepeople.',
  behaviour: 'read',
  input: { personId, recordId: z.string().describe('The catchup’s id') },
  output: {
    wouldSend: z.boolean().describe('Whether there is anything to send, and somewhere to send it.'),
    to: words('The address.').optional(),
    subject: words('Its subject.').optional(),
    text: words('What it would say, or why there would be none.'),
  },
  run: async ({ api }, { personId: id, recordId: ref }) => {
    const held = pick((await readPerson(api, id)).records, ref, 'record');
    const preview = await api.json<SummaryPreview>(personPath(id, 'summary', held.id));
    return preview.ok
      ? { wouldSend: true, to: preview.to, subject: preview.subject, text: preview.text }
      : { wouldSend: false, text: WHY[preview.why] };
  },
  cli: {
    positionals: ['person', 'recordId'],
    examples: [
      'livepeople summary view "Priya Nair" 9c2e',
      'livepeople summary view "Priya Nair" 9c2e --json',
    ],
    prints: 'the email as it would be sent, or why there would be none',
    text: ({ wouldSend, to, subject, text }) =>
      wouldSend
        ? [`To: ${String(to)}`, `Subject: ${String(subject)}`, '', String(text)]
        : [String(text)],
  },
});

// The one MCP's refs and each app's links, by the word they start with.
const APP_OF: Readonly<Record<string, (typeof CONNECTED_APPS)[number]>> = {
  diagram: 'livediagram',
  plan: 'liveplanner',
  doc: 'livedocuments',
  design: 'livedesign',
  knowledgebase: 'liveknowledge',
  site: 'livesites',
};

/** The app and the item a ref ("plan:<id>") or a link names. */
export function fileNamed(given: string): { app: string; itemId: string } {
  const [, kind, itemId] = /^([a-z]+):([\w-]{1,64})$/.exec(given) ?? [];
  const app = kind && (APP_OF[kind] ?? CONNECTED_APPS.find((name) => name === kind));
  if (app) return { app, itemId: itemId! };
  const link = URL.canParse(given) ? new URL(given) : null;
  const host =
    link &&
    CONNECTED_APPS.find(
      (name) => link.hostname === `www.${name}.app` || link.hostname === `${name}.app`,
    );
  const id = link && /^\/[a-z]+\/([\w-]{1,64})\/?$/.exec(link.pathname)?.[1];
  if (host && id && id !== 'shared') return { app: host, itemId: id };
  throw refuse(
    'Name the file as find_items does ("plan:<id>"), or by its own link. A share link or a person can’t be connected.',
  );
}

export const connectFile = defineOp({
  tool: 'connect_file',
  verb: 'file.connect',
  title: 'Connect a file',
  description:
    'Connect a diagram, plan, doc, design, knowledgebase, site or huddle to someone, so it shows on their Dashboard. Each reader sees it with their own access to that file, so this shares nothing. To make a new file for someone, create it in its own app, then connect it here.',
  behaviour: 'write',
  input: { personId, file: z.string().describe('The file, as "plan:<id>", or its link') },
  output: {
    id: words('The connection’s id, to disconnect it by.'),
    app: words('Its app.'),
    itemId: words('Its id there.'),
  },
  run: async (ctx, { personId: id, file }) => {
    const named = fileNamed(file);
    const { files } = await readPerson(ctx.api, id);
    const there = files.find((f) => f.app === named.app && f.itemId === named.itemId);
    if (there) return { id: there.id, ...named };
    return {
      ...named,
      id: (
        await ctx.api.json<{ id: string }>(personPath(id, 'files'), {
          method: 'POST',
          body: JSON.stringify({ id: ctx.newId(), ...named }),
        })
      ).id,
    };
  },
  cli: {
    positionals: ['person', 'file'],
    examples: [
      'livepeople file connect "Priya Nair" plan:3b1c',
      'livepeople file connect "Priya Nair" https://www.livedocuments.app/document/3b1c',
    ],
    prints: 'the app and the connection’s id',
    text: ({ app, id }) => [`${String(app)}  ${String(id)}`],
  },
});

export const disconnectFile = defineOp({
  tool: 'disconnect_file',
  verb: 'file.disconnect',
  title: 'Disconnect a file',
  description: 'Take a connected file off someone’s Dashboard. The file itself stays as it is.',
  behaviour: 'destructive',
  input: { personId, fileId: z.string().describe('The connection’s id, or the file’s own') },
  output: { disconnected: done },
  run: async ({ api }, { personId: id, fileId }) => {
    const file = pick((await readPerson(api, id)).files, fileId, 'file', ({ itemId }) => itemId);
    await api.text(personPath(id, 'files', file.id), { method: 'DELETE' });
    return { disconnected: true };
  },
  cli: {
    positionals: ['person', 'fileId'],
    examples: [
      'livepeople file disconnect "Priya Nair" 3b1c',
      'livepeople file disconnect "Priya Nair" 3b1c --json',
    ],
    prints: 'that it is disconnected',
    text: () => ['disconnected'],
  },
});
