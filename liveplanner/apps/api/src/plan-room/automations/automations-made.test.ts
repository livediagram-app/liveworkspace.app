import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUTOMATION_ADDRESS_EMAILS_PER_DAY,
  NO_CARDS_NAMED,
  defaultCatalogue,
  type AutomationRule,
  type AutomationRun,
  type AutomationStep,
  type Item,
  type ItemTypeDef,
} from '@liveplanner/items';
import type { AutomationSecretResponse } from '@liveplanner/api-schema';
import { endRepeatWorld } from '../test-repeat-world';
import { automationWorld, type AutomationWorld } from './test-automation-world';
import type { AutomationsAi } from '../../types';

// The owner's day of emails to typed-in addresses, as accounts would answer it: room for all of them.
vi.mock('@liveworkspace/index-app', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@liveworkspace/index-app')>()),
  accountsAllowance: () => async (asked: { count: number }) => asked.count,
}));

// A rule's steps build on each other (docs/specs/026-plan/automations.md "Steps build on each other", Work Tracker
// 1905) and Send Email to an Email field of the card with `{{card.comments}}` (spec "An Email field of the card",
// "Values", Work Tracker 1914), end to end through the real worker and the plan's room.
vi.mock('../../auth/accounts', async () => (await import('../test-accounts-mock')).accountsMock);
type Sent = { to: string; subject: string; html: string; unsubscribeUrl?: string };
const sent = vi.hoisted(() => [] as Sent[]);
vi.mock('../../email/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../email/client')>()),
  emailEnabled: () => true,
  sendEmail: async (_env: unknown, msg: Sent) => {
    sent.push(msg);
    return { sent: true };
  },
}));

const FEEDBACK: ItemTypeDef = {
  id: 'feedback',
  label: 'Feedback',
  newTitle: 'New feedback',
  glyph: 'task',
  color: '#2563eb',
  fields: ['title', 'description', 'status', 'priority', 'labels', 'f-mail', 'f-response'],
  custom: [
    { id: 'f-mail', label: 'Email Address', kind: 'email' },
    { id: 'f-response', label: 'Response', kind: 'longtext' },
  ],
};

let w: AutomationWorld;
beforeEach(async () => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  sent.length = 0;
  w = await automationWorld();
  const put = await w.send('PUT', '/api/projects/A/item-types', {
    itemTypes: {
      version: defaultCatalogue().version,
      types: [...defaultCatalogue().types, FEEDBACK],
    },
  });
  expect(put.status).toBeLessThan(300);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  endRepeatWorld();
});

const plan = () => w.plans.get('A')!;
const room = () => plan().room;
const db = () => plan().db;
const settle = () => new Promise((r) => setTimeout(r, 10));
const runs = async () =>
  (await (await w.call('GET', '/runs')).json<{ runs: AutomationRun[] }>()).runs;
const items = () => w.items('A');
const historyOf = (id: string) =>
  db().prepare('SELECT tag FROM item_history WHERE item_id = ? ORDER BY id').all(id);
const threadTexts = (cardId: string) =>
  (
    db()
      .prepare("SELECT comments FROM card_threads WHERE cards LIKE '%' || ? || '%'")
      .all(cardId) as { comments: string }[]
  ).map((r) => (JSON.parse(r.comments) as { text: string }[])[0]!.text);
const lines = (run: AutomationRun) => run.steps.map((s) => s.text);
async function makeFeedback(fields: Record<string, unknown>): Promise<Item> {
  const res = await w.send('POST', '/api/projects/A/items', {
    type: 'feedback',
    fields,
    place: { status: 'todo' },
  });
  expect(res.status).toBe(201);
  return (await res.json<{ item: Item }>()).item;
}

const emailField = (body = 'Thanks: we logged it as {{card.key}}.') =>
  ({
    kind: 'email',
    to: { field: 'f-mail' },
    subject: 'About {{card.title}}',
    body,
  }) as const;

async function webhookRule(steps: AutomationStep[]): Promise<AutomationRule> {
  return w.rule({ name: 'Feedback From the Apps', trigger: { kind: 'incoming_webhook' }, steps });
}
async function call(rule: AutomationRule, body: unknown) {
  const res = await w.call('POST', `/${rule.id}/secret`);
  const { secret } = await res.json<AutomationSecretResponse>();
  const hook = await w.raw(
    new Request(`https://api.test/api/hooks/automations/A/${rule.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}` },
      body: JSON.stringify(body),
    }),
  );
  expect(hook.status).toBe(202);
  await room().alarm();
  await settle();
}

const createFeedback: AutomationStep = {
  kind: 'create_card',
  type: 'feedback',
  title: '{{webhook.title}}',
  fields: [{ field: 'f-mail', text: '{{webhook.email}}' }],
};

describe('Create Card hands its card on (Work Tracker 1905)', () => {
  it('a webhook naming no card: Create Card then Send Email makes the card and emails its Email field', async () => {
    const rule = await webhookRule([
      createFeedback,
      { kind: 'set_field', field: 'priority', value: { text: 'high' } },
      emailField(),
    ]);
    await call(rule, { title: 'Slow board', email: 'Ana@Example.com' });
    const made = (await items()).find((i) => i.fields['title'] === 'Slow board')!;
    expect(made.fields).toMatchObject({ 'f-mail': 'Ana@Example.com', priority: 'high' });
    // One write: the card made with the Set Field in it, no patch after.
    expect(historyOf(made.id)).toHaveLength(1);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: 'ana@example.com', subject: 'About Slow board' });
    expect(sent[0]!.html).toContain(`we logged it as F-${made.key}.`);
    expect(sent[0]!.html).toContain('your address is on a card in the plan');
    expect(sent[0]!.html).not.toContain('Open the card');
    expect(sent[0]!.unsubscribeUrl).toMatch(/\/api\/email-optout\/A\//);
    const [run] = await runs();
    expect(run).toMatchObject({
      result: 'done',
      card: { id: made.id, key: made.key, title: 'Slow board' },
    });
    expect(lines(run!)).toEqual([
      'Webhook received: no card',
      'Create Feedback "Slow board"',
      'Set Priority to High',
      'Send Email to ana@example.com',
    ]);
    // The day's count of emails to addresses outside the plan took it.
    expect(db().prepare('SELECT SUM(sent) AS n FROM automation_email_days').get()).toEqual({
      n: 1,
    });
  });

  it('a card step before the Create Card still makes a run with no card Skipped', async () => {
    const rule = await webhookRule([{ kind: 'flag' }, createFeedback]);
    await call(rule, { title: 'x' });
    expect((await runs())[0]).toMatchObject({ result: 'skipped', reason: NO_CARDS_NAMED });
    expect((await items()).some((i) => i.fields['title'] === 'x')).toBe(false);
  });

  it('in a run with a card: the step before lands on it, the steps after on the new card, one write each', async () => {
    await w.rule({
      name: 'Follow Up',
      steps: [
        { kind: 'add_label', label: 'followed' },
        { kind: 'create_card', type: 'feedback', title: 'Follow up {{card.title}}' },
        { kind: 'move', status: 'doing' },
        { kind: 'comment', text: '{{card.key}} made by {{rule}}' },
        {
          kind: 'if',
          conditions: [{ kind: 'column', statuses: ['doing'] }],
          then: [{ kind: 'flag' }],
          else: [],
        },
      ],
    });
    const c = await w.make('A', { title: 'Login fails' });
    const before = historyOf(c.id).length;
    await w.send('POST', `/api/projects/A/items/${c.id}/move`, { status: 'done' });
    await room().alarm();
    const all = await items();
    const made = all.find((i) => i.fields['title'] === 'Follow up Login fails')!;
    const trig = all.find((i) => i.id === c.id)!;
    expect(trig.fields['labels']).toEqual(['followed']);
    expect(trig.fields['flagged']).toBeUndefined();
    expect(made.fields).toMatchObject({ status: 'doing', flagged: true });
    // The move by a person and the rule's one write on the triggering card; the new card made once.
    expect(historyOf(c.id)).toHaveLength(before + 2);
    expect(historyOf(made.id)).toHaveLength(1);
    expect(threadTexts(made.id)).toEqual([`F-${made.key} made by Follow Up`]);
    expect(threadTexts(c.id)).toEqual([]);
    const [run] = await runs();
    expect(run).toMatchObject({ result: 'done', card: { id: c.id } });
    expect(lines(run!).slice(1)).toEqual([
      'Add Label followed',
      'Create Feedback "Follow up Login fails"',
      `F-${made.key} Move to In Progress`,
      `F-${made.key} Add Comment`,
      'Column is In Progress (In Progress)',
      `F-${made.key} Flag`,
    ]);
  });

  it('leaves a rule whose Create Card is its last step running as before', async () => {
    await w.rule({
      name: 'Verify',
      steps: [
        { kind: 'flag' },
        { kind: 'create_card', type: 'task', title: 'Verify {{card.title}}', copy: ['labels'] },
      ],
    });
    const c = await w.make('A', { title: 'Bug', labels: ['web'] });
    await w.send('POST', `/api/projects/A/items/${c.id}/move`, { status: 'done' });
    await room().alarm();
    const made = (await items()).find((i) => i.fields['title'] === 'Verify Bug')!;
    expect(made.fields['labels']).toEqual(['web']);
    expect((await items()).find((i) => i.id === c.id)!.fields['flagged']).toBe(true);
    const [run] = await runs();
    expect(run).toMatchObject({ result: 'done', card: { id: c.id } });
    expect(lines(run!).slice(1)).toEqual(['Flag', 'Create Task "Verify Bug"']);
  });

  it('Test on a Card shows the steps after Create Card on the number the card would take, writing nothing', async () => {
    const rule = await w.rule({
      name: 'Follow Up',
      steps: [{ kind: 'create_card', type: 'feedback', title: 'n' }, { kind: 'flag' }],
    });
    const c = await w.make('A', { title: 'Try' });
    const count = (await items()).length;
    const res = await w.call('POST', '/test', { rule, item: c.id, ruleId: rule.id });
    const { run } = await res.json<{ run: AutomationRun }>();
    expect(run.card).toMatchObject({ id: c.id });
    expect(lines(run).at(-1)).toMatch(/^F-\d+ Flag$/);
    expect(await items()).toHaveLength(count);
  });

  it('a Wait after Create Card goes on with the card it made', async () => {
    const rule = await webhookRule([
      createFeedback,
      { kind: 'wait', hours: 2 },
      { kind: 'add_label', label: 'later' },
    ]);
    await call(rule, { title: 'Held', email: 'a@b.co' });
    const made = (await items()).find((i) => i.fields['title'] === 'Held')!;
    expect((await runs())[0]).toMatchObject({ result: 'waiting', card: { id: made.id } });
    db()
      .prepare('UPDATE automation_waiting SET at = ?')
      .run(Date.now() - 1);
    room().automations.schedule.restoreTimes();
    await room().alarm();
    await room().alarm();
    expect((await items()).find((i) => i.id === made.id)!.fields['labels']).toEqual(['later']);
    expect((await runs()).map((r) => r.result).sort()).toEqual(['done', 'done']);
  });
});

describe('each step reads the card as the steps before it left it (Work Tracker 1905)', () => {
  it('an If on Priority after Set Field of Priority reads what it set, in one write', async () => {
    await w.rule({
      name: 'Escalate',
      steps: [
        { kind: 'set_field', field: 'priority', value: { text: 'urgent' } },
        {
          kind: 'if',
          conditions: [{ kind: 'field', field: 'priority', op: 'is', value: 'urgent' }],
          then: [{ kind: 'add_label', label: 'hot' }],
          else: [{ kind: 'add_label', label: 'cold' }],
        },
      ],
    });
    const c = await w.make('A', { title: 'Down', priority: 'low' });
    const before = historyOf(c.id).length;
    await w.send('POST', `/api/projects/A/items/${c.id}/move`, { status: 'done' });
    await room().alarm();
    const after = (await items()).find((i) => i.id === c.id)!;
    expect(after.fields).toMatchObject({ priority: 'urgent', labels: ['hot'] });
    expect(historyOf(c.id)).toHaveLength(before + 2);
  });
});

describe('Send Email to an Email field (Work Tracker 1914)', () => {
  const onMove = (steps: AutomationStep[]) => w.rule({ name: 'Respond', steps });
  async function moved(fields: Record<string, unknown>) {
    const c = await makeFeedback({ title: 'Report', ...fields });
    await w.send('POST', `/api/projects/A/items/${c.id}/move`, { status: 'done' });
    await room().alarm();
    await settle();
    return { c, run: (await runs())[0]! };
  }

  it.each([
    ['empty', {}, 'Not emailed: Email Address is empty'],
    [
      'not an address',
      { 'f-mail': 'nobody' },
      'Not emailed: Email Address is not an email address',
    ],
  ])(
    'sends nothing when the field is %s, the run Skipped with the reason',
    async (_, fields, why) => {
      await onMove([emailField()]);
      const { run } = await moved(fields);
      expect(sent).toHaveLength(0);
      expect(run).toMatchObject({ result: 'skipped', reason: why });
      expect(run.steps.at(-1)).toEqual({ kind: 'action', ok: false, text: why });
    },
  );

  it('counts toward the 50 a day and respects an unsubscribe', async () => {
    await onMove([emailField()]);
    const today = Math.floor(Date.now() / 86_400_000) * 86_400_000;
    db()
      .prepare('INSERT INTO automation_email_days (day, sent) VALUES (?, ?)')
      .run(today, AUTOMATION_ADDRESS_EMAILS_PER_DAY);
    const capped = await moved({ 'f-mail': 'ana@example.com' });
    expect(sent).toHaveLength(0);
    expect(capped.run).toMatchObject({ result: 'skipped' });
    expect(capped.run.reason).toContain('emails a day to typed-in addresses are spent');
    db().prepare('DELETE FROM automation_email_days').run();
    await moved({ 'f-mail': 'ana@example.com' });
    expect(sent).toHaveLength(1);
    const token = sent[0]!.unsubscribeUrl!.split('/').pop()!;
    const res = await w.raw(
      new Request(`https://api.test/api/email-optout/A/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'List-Unsubscribe=One-Click',
      }),
    );
    expect(res.status).toBe(200);
    const again = await moved({ 'f-mail': 'ana@example.com' });
    expect(sent).toHaveLength(1);
    expect(lines(again.run)).toContain('Not emailed: ana@example.com unsubscribed');
  });

  it('refuses a field that is no Email field on save', async () => {
    const res = await w.call('POST', '', {
      name: 'Bad',
      trigger: { kind: 'card_moved', to: ['done'] },
      conditions: [],
      steps: [{ ...emailField(), to: { field: 'f-response' } }],
      chain: false,
      timeZone: 'UTC',
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      path: 'steps.0.to.field',
      message: 'Response is not an Email field: Send Email goes to an Email field',
    });
  });

  it('fills {{card.comments}} with the card’s threads, oldest first, with their authors', async () => {
    await onMove([emailField('Notes:\n{{card.comments}}')]);
    const c = await makeFeedback({ title: 'Report', 'f-mail': 'ana@example.com' });
    await w.send('POST', `/api/projects/A/items/${c.id}/threads`, { text: 'First note' });
    await new Promise((r) => setTimeout(r, 2));
    await w.send('POST', `/api/projects/A/items/${c.id}/threads`, { text: 'Second note' });
    await w.send('POST', `/api/projects/A/items/${c.id}/move`, { status: 'done' });
    await room().alarm();
    await settle();
    expect(sent).toHaveLength(1);
    const html = sent[0]!.html;
    expect(html.indexOf('First note')).toBeGreaterThan(-1);
    expect(html.indexOf('First note')).toBeLessThan(html.indexOf('Second note'));
  });
});

describe('Summarise Card then Send Email in one run (Work Tracker 1914)', () => {
  type Call = { inputs: Record<string, unknown> };
  let calls: Call[];
  beforeEach(() => {
    calls = [];
    const ai: AutomationsAi = {
      run: (_model, inputs) => {
        calls.push({ inputs });
        return Promise.resolve({ response: { summary: 'We fixed the slow board in 1.2.' } });
      },
    };
    Reflect.set(w.env, 'AI', ai);
    plan().restart();
  });

  it('sends every comment to the AI, and the email reads the summary it just wrote', async () => {
    await w.rule({
      name: 'Respond',
      steps: [
        { kind: 'ai', task: 'summarise', field: 'f-response' },
        emailField('{{card.field.Response}}'),
      ],
    });
    const c = await makeFeedback({ title: 'Slow board', 'f-mail': 'ana@example.com' });
    // A moment apart, so oldest first is one order.
    for (const text of ['one', 'two', 'three', 'four', 'five', 'six', 'seven']) {
      await w.send('POST', `/api/projects/A/items/${c.id}/threads`, { text });
      await new Promise((r) => setTimeout(r, 2));
    }
    await w.send('POST', `/api/projects/A/items/${c.id}/move`, { status: 'done' });
    await room().alarm();
    await settle();
    const user = (calls[0]!.inputs['messages'] as { content: string }[])[1]!.content;
    expect((JSON.parse(user) as { card: { comments: string[] } }).card.comments).toEqual([
      'one',
      'two',
      'three',
      'four',
      'five',
      'six',
      'seven',
    ]);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.html).toContain('We fixed the slow board in 1.2.');
    expect((await runs())[0]).toMatchObject({ result: 'done' });
  });

  it('a webhook naming no card: Create Card, Summarise into a field, then Send Email reads it on the new card', async () => {
    const rule = await webhookRule([
      createFeedback,
      { kind: 'ai', task: 'summarise', field: 'f-response' },
      emailField('{{card.field.Response}}'),
      { kind: 'comment', text: 'Replied to {{card.key}}' },
    ]);
    await call(rule, { title: 'Slow board', email: 'ana@example.com' });
    const made = (await items()).find((i) => i.fields['title'] === 'Slow board')!;
    expect(made.fields['f-response']).toBe('We fixed the slow board in 1.2.');
    expect(sent).toHaveLength(1);
    expect(sent[0]!.html).toContain('We fixed the slow board in 1.2.');
    expect(threadTexts(made.id)).toEqual([`Replied to F-${made.key}`]);
    const [run] = await runs();
    expect(run).toMatchObject({ result: 'done', card: { id: made.id } });
  });
});

describe('the card a webhook made, its email unsubscribed (Work Tracker 1905, 1914)', () => {
  it('says so on the new card, and the rest of the run goes on', async () => {
    const rule = await webhookRule([createFeedback, emailField()]);
    await call(rule, { title: 'First', email: 'ana@example.com' });
    expect(sent).toHaveLength(1);
    const token = sent[0]!.unsubscribeUrl!.split('/').pop()!;
    const res = await w.raw(
      new Request(`https://api.test/api/email-optout/A/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'List-Unsubscribe=One-Click',
      }),
    );
    expect(res.status).toBe(200);
    await call(rule, { title: 'Second', email: 'ana@example.com' });
    expect(sent).toHaveLength(1);
    const second = (await runs()).find((r) => r.card?.title === 'Second')!;
    expect(second.result).toBe('done');
    expect(lines(second)).toContain('Not emailed: ana@example.com unsubscribed');
  });
});
