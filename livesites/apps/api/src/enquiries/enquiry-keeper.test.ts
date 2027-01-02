// What happens to a visitor's answer (docs/specs/040-publishing/enquiries.md "How an answer travels"), in the site's
// real room: kept first, sent by its form's rule, and never lost whatever that rule, the month or the mail does.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ENQUIRIES_MAX } from '@livesites/api-schema/enquiries';
import { DOC } from '../site-room/automations/test-automation-world';
import {
  DAY,
  MINUTE,
  enquiryWorld,
  held,
  newId,
  PLAN,
  sendTo,
  toOwner,
  toPlan,
  toSlack,
  type EnquiryWorld,
} from './testing';

vi.mock('../accounts/people', async (real) => ({
  ...(await real<typeof import('../accounts/people')>()),
  emailOf: async (_env: unknown, id: string) => held.addresses.get(id) ?? null,
}));
vi.mock('../publish/site-registry', () => ({
  siteRegistry: () => ({
    site: async () => (held.live ? { state: 'live', buildId: 'b1', owner: 'user_ana' } : null),
  }),
}));
// The owner's day of emails to typed-in addresses, over everything they own.
const ownersDay = vi.hoisted(() => ({ left: 200 }));
vi.mock('@liveworkspace/index-app', async (real) => ({
  ...(await real<typeof import('@liveworkspace/index-app')>()),
  accountsAllowance: () => async (asked: { count: number }) => {
    const taken = Math.min(asked.count, ownersDay.left);
    ownersDay.left -= taken;
    return taken;
  },
}));

const BASE = `/api/sites/${DOC}`;
// Noon, so a few minutes or hours never turn the day by themselves.
const NOON = Date.parse('2027-01-04T12:00:00Z');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOON);
  held.live = null;
  held.addresses.clear();
  ownersDay.left = 200;
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const subjects = (w: EnquiryWorld) => w.mail.map((m) => m.subject);
const toggle = (w: EnquiryWorld, enabled: boolean) =>
  w.send('POST', `${BASE}/automations/${w.enquiryRules()[0]!.id}/toggle`, { enabled });

describe('a new form', () => {
  it('emails its owner straight away, with nothing set up, and replying writes to the visitor', async () => {
    const w = await enquiryWorld({ sec_1: {} }, { opened: false });
    const id = await w.visit('sec_1');
    // Thanked with the answer kept and nothing sent yet.
    expect(w.row(id)).toMatchObject({ state: 'new', places: {} });
    expect(w.mail).toHaveLength(0);
    await w.wake();
    expect(w.mail).toHaveLength(1);
    expect(w.mail[0]).toMatchObject({
      to: 'ana@example.com',
      subject: 'New message from Launch',
      replyTo: 'ada@example.com',
    });
    expect(w.mail[0]!.html).toContain('Two loaves, please');
    expect(w.row(id)).toMatchObject({ state: 'sent', reason: null });
    expect(w.row(id).delete_after - Date.now()).toBe(30 * DAY);
    expect(w.month.spent).toBe(1);
    expect(w.rows('SELECT answers FROM answer_totals')[0]).toMatchObject({ answers: 1 });
  });

  it('puts no answer in the queue, on the Audit Trail or in a log', async () => {
    const w = await enquiryWorld();
    await sendTo(w, [toOwner(), toPlan(), { kind: 'take_snapshot', name: '{{answer.sec_1_msg}}' }]);
    const logs: unknown[] = [];
    for (const m of ['info', 'warn', 'error'] as const)
      vi.spyOn(console, m).mockImplementation((...a) => void logs.push(a));
    await w.visit('sec_1');
    expect(JSON.stringify(w.queued())).not.toMatch(/loaves|ada@|Lovelace/);
    await w.wake();
    expect(JSON.stringify(w.rows('SELECT * FROM automation_runs'))).not.toMatch(
      /loaves|ada@|Lovelace/,
    );
    expect(JSON.stringify(logs)).not.toMatch(/loaves|ada@|Lovelace/);
  });
});

describe('several places', () => {
  it('goes to all of them in one run, each answer in its own field of the card', async () => {
    const w = await enquiryWorld();
    await sendTo(w, [toOwner(), toPlan()]);
    const id = await w.visit('sec_1');
    await w.wake();
    expect(w.mail).toHaveLength(1);
    expect(w.cards).toHaveLength(1);
    expect(w.cards[0]).toMatchObject({
      owner: 'user_ana',
      planId: 'plan_1',
      typeId: 'lead',
      status: 'new',
      title: 'Ada Lovelace',
      replyTo: 'ada@example.com',
      answers: [
        { label: 'Your Name', value: 'Ada Lovelace' },
        { label: 'Email', value: 'ada@example.com' },
        { label: 'Message', value: 'Two loaves, please' },
      ],
    });
    expect(w.month.spent).toBe(1);
    expect(w.row(id).state).toBe('sent');
  });

  it('sends the rest when one fails, and says which', async () => {
    const w = await enquiryWorld();
    await sendTo(w, [toPlan(), toOwner()]);
    w.planner.status = 403;
    const id = await w.visit('sec_1');
    await w.wake();
    expect(subjects(w)).toContain('New message from Launch');
    expect(w.row(id)).toMatchObject({ state: 'unsent', reason: 'failed' });
    expect(w.row(id).places['card:plan_1']).toMatchObject({ state: 'failed', label: 'Leads' });
    expect(w.row(id).places['card:plan_1']!.reason).toContain('can’t be reached');
    expect(w.row(id).places['email:owner']).toMatchObject({ state: 'sent' });
    expect(w.row(id).delete_after).toBe(NOON + 90 * DAY);
  });

  it('lets each form have its own rule, and the answer choose between people', async () => {
    const w = await enquiryWorld({ sec_1: {}, sec_2: { page: 'Weddings' } });
    expect(w.enquiryRules().map((r) => r.name)).toEqual([
      'Enquiries from Order',
      'Enquiries from Weddings',
    ]);
    await sendTo(w, [
      {
        kind: 'if',
        conditions: [{ kind: 'answer', field: 'sec_1_msg', op: 'contains', text: 'cake' }],
        then: [toPlan()],
        else: [toOwner()],
      },
    ]);
    await w.visit('sec_1', newId(), { msg: 'A CAKE for Friday' });
    await w.wake();
    expect([w.cards.length, w.mail.length]).toEqual([1, 0]);
    await w.visit('sec_1');
    await w.visit('sec_2');
    await w.wake();
    expect([w.cards.length, w.mail.length]).toEqual([1, 2]);
  });
});

describe('sent once', () => {
  it('keeps the same message once, however many times it is sent', async () => {
    const w = await enquiryWorld();
    const id = await w.visit('sec_1');
    await w.visit('sec_1', id);
    expect(await w.room.enquiryKept(DOC, id)).toBe(true);
    await w.wake();
    await w.visit('sec_1', id);
    await w.wake();
    expect(w.mail).toHaveLength(1);
    expect(w.rows('SELECT id FROM enquiries')).toHaveLength(1);
    expect(w.rows('SELECT answers FROM answer_totals')[0]).toMatchObject({ answers: 1 });
  });

  it('starts again an answer a restart left with no result, once it is 2 minutes old', async () => {
    const w = await enquiryWorld();
    const id = await w.visit('sec_1');
    // Kept, and the room stopped before its rule ran: its place in the queue is gone with it.
    w.db.exec('DELETE FROM automation_queue');
    await w.wake(MINUTE);
    expect(w.mail).toHaveLength(0);
    await w.wake(MINUTE + 1000);
    await w.wake();
    expect(w.mail).toHaveLength(1);
    expect(w.row(id)).toMatchObject({ state: 'sent', tries: 2 });
  });

  it('goes on from where a restart cut it off: what arrived stays once, and is not paid for twice', async () => {
    const w = await enquiryWorld();
    await sendTo(w, [toOwner(), toPlan()]);
    const id = await w.visit('sec_1');
    await w.wake();
    const { rules } = w.row(id);
    const [rule] = Object.keys(rules);
    // As the row stood between the email and the card.
    w.db
      .prepare("UPDATE enquiries SET state = 'new', places = ?, rules = ?, raised_at = ?")
      .run(
        JSON.stringify({ 'email:owner': { rule, label: 'x', state: 'sent', at: 1 } }),
        JSON.stringify({ [rule!]: { paid: true } }),
        Date.now() - 3 * MINUTE,
      );
    w.room.enquiries.rearm();
    await w.wake(11 * MINUTE);
    await w.wake();
    expect(w.mail).toHaveLength(1);
    expect(w.cards).toHaveLength(2);
    expect(w.cards[1]!['sendId']).toBe(w.cards[0]!['sendId']);
    expect(w.month.spent).toBe(1);
    expect(w.row(id).state).toBe('sent');
  });

  it('never repeats an email nobody can say arrived, and says so', async () => {
    const w = await enquiryWorld();
    w.emailDown.on = true;
    w.emailDown.code = null;
    const id = await w.visit('sec_1');
    await w.wake();
    expect(w.row(id)).toMatchObject({ state: 'unsent', reason: 'unsure' });
    w.emailDown.on = false;
    for (let i = 0; i < 4; i += 1) await w.wake(15 * MINUTE);
    expect(subjects(w)).not.toContain('New message from Launch');
  });

  it('wakes for nothing once every answer has its result', async () => {
    const w = await enquiryWorld();
    await w.visit('sec_1');
    expect(w.room.enquiries.at).not.toBeNull();
    await w.wake();
    // Only the day it is deleted by itself.
    expect(w.room.enquiries.at).toBe(Date.now() + 30 * DAY);
  });
});

describe('when the rule can’t send it', () => {
  it('keeps it and tells the owner at once with the month’s runs used, sending nothing when the next month starts', async () => {
    const w = await enquiryWorld();
    w.month.left = 1;
    const first = await w.visit('sec_1');
    const second = await w.visit('sec_1');
    await w.wake();
    expect(w.row(first).state).toBe('sent');
    expect(w.row(second)).toMatchObject({ state: 'unsent', reason: 'month' });
    expect(subjects(w)).toEqual(['New message from Launch', '1 enquiry is waiting for you']);
    expect(w.mail[1]!.html).toContain('automation runs are used');
    expect(w.mail[1]!.html).not.toMatch(/loaves|ada@|Lovelace/);
    w.month.left = 250;
    vi.setSystemTime(Date.parse('2027-02-01T09:00:00Z'));
    await w.wake();
    await w.wake(11 * MINUTE);
    expect(w.row(second).state).toBe('unsent');
    expect(w.month.spent).toBe(1);
  });

  it('stops a message the month has no run left for, with the email gone', async () => {
    const w = await enquiryWorld();
    await sendTo(w, [toOwner(), toSlack]);
    vi.spyOn(w.room.automations.deps()!.kit, 'sends', 'get').mockReturnValue(null);
    w.month.left = 1;
    const id = await w.visit('sec_1');
    await w.wake();
    expect(subjects(w)).toContain('New message from Launch');
    expect(w.row(id)).toMatchObject({ state: 'unsent' });
    expect(w.row(id).places['notify:w1']!.state).not.toBe('sent');
  });

  it('keeps it with the rule off, deleted or paused, each saying which', async () => {
    const w = await enquiryWorld();
    await toggle(w, false);
    const off = await w.visit('sec_1');
    expect(w.row(off)).toMatchObject({ state: 'unsent', reason: 'off' });
    w.db.exec(
      `UPDATE automation_rules SET body = json_set(body, '$.paused', json('{"reason":"down","at":1}'))`,
    );
    expect(w.row(await w.visit('sec_1')).reason).toBe('paused');
    await w.send('DELETE', `${BASE}/automations/${w.enquiryRules()[0]!.id}`);
    expect(w.row(await w.visit('sec_1')).reason).toBe('no_rule');
    // Deleted on purpose stays deleted: opening the site makes it no other.
    await w.send('GET', `${BASE}/enquiries/forms`);
    expect(w.enquiryRules()).toHaveLength(0);
    await w.wake();
    expect(subjects(w)).toEqual(['3 enquiries are waiting for you']);
    expect(w.month.spent).toBe(0);
  });

  it('pauses after ten failures in a row, and keeps every answer before and after', async () => {
    const w = await enquiryWorld();
    w.emailDown.on = true;
    for (let i = 0; i < 12; i += 1) {
      await w.visit('sec_1');
      await w.wake();
    }
    const [rule] = w.enquiryRules();
    expect(rule).toMatchObject({ enabled: false, paused: { reason: expect.any(String) } });
    const reasons = w.rows(
      'SELECT reason, COUNT(*) AS n FROM enquiries GROUP BY reason ORDER BY n',
    );
    expect(reasons).toEqual([
      { reason: 'paused', n: 2 },
      { reason: 'failed', n: 10 },
    ]);
  });

  it('pauses at once, free, when its author can’t edit the site now', async () => {
    const w = await enquiryWorld();
    w.db.exec(
      `UPDATE automation_rules SET body = json_set(body, '$.edited.by.id', 'deleted-account')`,
    );
    const { ANONYMISED_PERSON } = await import('@liveworkspace/index-client');
    w.db
      .prepare(`UPDATE automation_rules SET body = json_set(body, '$.edited.by.id', ?)`)
      .run(ANONYMISED_PERSON);
    const id = await w.visit('sec_1');
    await w.wake();
    expect(w.row(id)).toMatchObject({ state: 'unsent', reason: 'access' });
    expect(w.enquiryRules()[0]).toMatchObject({
      enabled: false,
      paused: { reason: 'Stopped: no access to this site' },
    });
    expect(w.month.spent).toBe(0);
  });

  it('tells the owner once a day while any waits, and at once again after none did', async () => {
    const w = await enquiryWorld();
    await toggle(w, false);
    const id = await w.visit('sec_1');
    await w.wake();
    await w.visit('sec_1');
    await w.wake(20 * MINUTE);
    expect(subjects(w)).toEqual(['1 enquiry is waiting for you']);
    await w.wake(DAY);
    expect(subjects(w).at(-1)).toBe('2 enquiries are waiting for you');
    for (const { id: each } of w.rows('SELECT id FROM enquiries'))
      await w.send('PUT', `${BASE}/enquiries/${String(each)}`, { replied: true });
    await w.wake(DAY);
    expect(w.mail).toHaveLength(2);
    await w.send('PUT', `${BASE}/enquiries/${id}`, { replied: false });
    await w.wake();
    expect(w.mail).toHaveLength(3);
  });
});

describe('a day’s limit', () => {
  it('keeps what is past it, sends it by itself once the day turns, and spends no second run', async () => {
    const w = await enquiryWorld();
    await sendTo(w, [{ ...toOwner(), to: { addresses: ['shop@example.com', 'van@example.com'] } }]);
    ownersDay.left = 1;
    const id = await w.visit('sec_1');
    await w.wake();
    expect(w.row(id)).toMatchObject({
      state: 'unsent',
      reason: 'limit',
      retry_at: Date.parse('2027-01-05T00:00:00Z'),
    });
    ownersDay.left = 200;
    await w.wake(DAY / 2 + MINUTE);
    await w.wake();
    // The one it had reached is not written to again.
    expect(w.mail.filter((m) => m.subject.startsWith('New')).map((m) => m.to)).toEqual([
      'shop@example.com',
      'van@example.com',
    ]);
    expect(w.row(id).state).toBe('sent');
    expect(w.month.spent).toBe(1);
  });
});

describe('a wait', () => {
  it('follows up only if nobody has replied, for one run, and lets an answer deleted meanwhile go', async () => {
    const w = await enquiryWorld();
    await sendTo(
      w,
      [
        { kind: 'wait', hours: 48 },
        { ...toOwner(), subject: 'No reply yet' },
      ],
      {
        conditions: [{ kind: 'not_replied' }],
      },
    );
    const ids = [await w.visit('sec_1'), await w.visit('sec_1'), await w.visit('sec_1')];
    await w.wake();
    expect(w.row(ids[0]!)).toMatchObject({ state: 'unsent', reason: 'waiting' });
    expect(JSON.stringify(w.rows('SELECT * FROM automation_waiting'))).not.toContain('loaves');
    await w.send('PUT', `${BASE}/enquiries/${ids[1]}`, { replied: true });
    await w.send('DELETE', `${BASE}/enquiries/${ids[2]}`);
    await w.wake(2 * DAY);
    await w.wake();
    expect(subjects(w).filter((s) => s === 'No reply yet')).toHaveLength(1);
    expect(w.row(ids[0]!).state).toBe('sent');
    expect(w.month.spent).toBe(3);
  });
});

describe('sent on by hand', () => {
  const send = (w: EnquiryWorld, body: object) =>
    w.send('POST', `${BASE}/enquiries/send`, body).then((r) => r.json<Record<string, unknown>>());

  it('is free, with the month used and the rule off, to the places the form has', async () => {
    const w = await enquiryWorld();
    await sendTo(w, [toOwner(), toPlan()]);
    await toggle(w, false);
    w.month.left = 0;
    const id = await w.visit('sec_1');
    expect(await send(w, { ids: [id] })).toEqual({ sent: 1, failed: [], left: 0 });
    expect([w.mail.length, w.cards.length, w.month.spent]).toEqual([1, 1, 0]);
    expect(w.row(id).state).toBe('sent');
    expect(w.enquiryRules()[0]!.enabled).toBe(false);
  });

  it('goes to the ticked places alone, and is Sent once it reached them', async () => {
    const w = await enquiryWorld();
    await sendTo(w, [toOwner(), toPlan()]);
    w.planner.status = 403;
    const id = await w.visit('sec_1');
    await w.wake();
    expect(w.row(id).state).toBe('unsent');
    await send(w, { ids: [id], places: ['email:owner'] });
    expect(w.mail.filter((m) => m.subject.startsWith('New'))).toHaveLength(2);
    expect(w.row(id)).toMatchObject({ state: 'sent', reason: null });
  });

  it('uses the owner’s email for a form with no rule, and says why one couldn’t go', async () => {
    const w = await enquiryWorld();
    await w.send('DELETE', `${BASE}/automations/${w.enquiryRules()[0]!.id}`);
    const a = await w.visit('sec_1');
    await w.visit('sec_1');
    w.emailDown.on = true;
    expect(await send(w, { ids: [a] })).toMatchObject({
      sent: 0,
      failed: [{ id: a, reason: expect.stringContaining('could not be sent') }],
    });
    w.emailDown.on = false;
    expect(await send(w, {})).toEqual({ sent: 2, failed: [], left: 0 });
  });

  it('sends each once when Send All is pressed twice at the same time', async () => {
    const w = await enquiryWorld();
    await sendTo(w, [toOwner(), toPlan()]);
    await toggle(w, false);
    for (let i = 0; i < 3; i += 1) await w.visit('sec_1');
    await Promise.all([send(w, {}), send(w, {})]);
    expect(w.mail.filter((m) => m.subject.startsWith('New'))).toHaveLength(3);
    expect(w.cards).toHaveLength(3);
  });

  it('sends one once when Send On is pressed twice at the same time', async () => {
    const w = await enquiryWorld();
    await sendTo(w, [toOwner(), toPlan()]);
    await toggle(w, false);
    const id = await w.visit('sec_1');
    await Promise.all([send(w, { ids: [id] }), send(w, { ids: [id] })]);
    expect(w.mail.filter((m) => m.subject.startsWith('New'))).toHaveLength(1);
    expect(w.cards).toHaveLength(1);
  });

  it('makes a second card only when asked to send again what had arrived', async () => {
    const w = await enquiryWorld();
    await sendTo(w, [toPlan()]);
    const id = await w.visit('sec_1');
    await w.wake();
    await send(w, { ids: [id] });
    expect(new Set(w.cards.map((c) => c['sendId'])).size).toBe(2);
    expect(PLAN.planId).toBe(w.cards[1]!['planId']);
  });
});

describe('how much and how long', () => {
  it('deletes by itself 30 days after it was sent and 90 days after it came if it wasn’t', async () => {
    const w = await enquiryWorld();
    const sent = await w.visit('sec_1');
    await w.wake();
    await toggle(w, false);
    const kept = await w.visit('sec_1');
    await w.wake(30 * DAY + MINUTE);
    expect(w.rows('SELECT id FROM enquiries')).toEqual([{ id: kept }]);
    expect(await w.room.enquiryKept(DOC, sent)).toBe(false);
    await w.wake(61 * DAY);
    expect(w.rows('SELECT id FROM enquiries')).toEqual([]);
  });

  it('makes room with the oldest sent, and never with one that was not', async () => {
    const w = await enquiryWorld();
    const fill = (state: string) =>
      w.db.exec(
        `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${ENQUIRIES_MAX})
         INSERT INTO enquiries (id, section, page, at, answers, state, raised_at, delete_after)
         SELECT 'x' || i, 'sec_1', 'Order', i, '[]', '${state}', i, ${NOON + 90 * DAY} FROM n`,
      );
    fill('sent');
    const id = await w.visit('sec_1');
    expect(w.row(id).state).toBe('new');
    expect(w.rows("SELECT id FROM enquiries WHERE id = 'x1'")).toHaveLength(0);
    w.db.exec('DELETE FROM enquiries');
    fill('unsent');
    expect(await w.visit('sec_1')).toBe('full');
    expect(w.rows('SELECT COUNT(*) AS n FROM enquiries')[0]).toEqual({ n: ENQUIRIES_MAX });
    await w.wake();
    expect(w.mail.at(-1)!.html).toContain('Enquiries is full');
  });

  it('refuses an answer too large to keep, whole', async () => {
    const w = await enquiryWorld();
    expect(await w.visit('sec_1', newId(), { msg: 'x'.repeat(97 * 1024) })).toBe('large');
    expect(w.rows('SELECT id FROM enquiries')).toHaveLength(0);
  });

  it('is in no copy, file or export of the site', async () => {
    const w = await enquiryWorld();
    await w.visit('sec_1');
    const all = JSON.stringify([
      await w.room.exportCopy(DOC, null, null),
      await w.room.exportFile(DOC, { ifVersion: null, tabId: null, code: null } as never),
      await w.room.exportTables(DOC),
      await w.room.exportComments(DOC),
    ]);
    expect(all).not.toMatch(/loaves|ada@|Lovelace/);
  });
});

it('Test Rule reads a made-up answer, marked Test, and keeps and sends nothing', async () => {
  const w = await enquiryWorld();
  const [rule] = w.enquiryRules();
  const res = await w.send('POST', `${BASE}/automations/test`, {
    rule: {
      ...rule,
      conditions: [{ kind: 'answer', field: 'sec_1_msg', op: 'contains', text: 'Test' }],
      steps: [{ ...toOwner(), subject: 'From {{answer.email}}: {{answer.sec_1_msg}}' }],
    },
  });
  const { run } = await res.json<{ run: { result: string; steps: { text: string }[] } }>();
  expect(run.result).toBe('done');
  expect(run.steps.at(-1)!.text).toContain('From test@example.com: Test: Message');
  expect([w.mail.length, w.rows('SELECT id FROM enquiries').length]).toEqual([0, 0]);
});
