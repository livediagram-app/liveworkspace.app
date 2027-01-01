// Words from outside the site (docs/specs/040-publishing/timed-changes.md "Words from outside"): never live without a
// person's yes, whatever the rule or the request says; the yes is for those exact words; and who may give it.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stepFromOutside } from '@livesites/design/automations';
import { ANA, BEN } from '../../site-room/automations/test-automation-world';
import { closed, DAY, MINUTE, timedWorld, type Outside } from './timed-world';

vi.mock('../../accounts/notify', async (original) => ({
  ...(await original<typeof import('../../accounts/notify')>()),
  notifyRecipients: async (_env: unknown, ids: string[]) =>
    new Map(ids.map((id) => [id, `${id}@example.com`])),
}));

let outside: Outside;
beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse('2026-12-01T10:00:00Z'), toFake: ['Date'] });
  outside = { author: 200, mail: [], fail: null };
  for (const level of ['info', 'debug', 'warn', 'error'] as const)
    vi.spyOn(console, level).mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const WEBHOOK = { kind: 'incoming_webhook' };
const notice = (words: string, ask?: boolean) => [
  { kind: 'show_notice', words, ...(ask === undefined ? {} : { ask }) },
];

// A call to the rule's own address, as the room hears one: queued for it with its fields.
async function calls(
  s: Awaited<ReturnType<typeof timedWorld>>,
  rule: string,
  note: string,
  id: string = crypto.randomUUID(),
) {
  const event = {
    id,
    kind: 'incoming',
    at: Date.now(),
    ruleId: rule,
    data: { 'webhook.note': note },
  };
  s.db
    .prepare('INSERT INTO automation_queue (event, at) VALUES (?, ?)')
    .run(JSON.stringify(event), Date.now());
  s.room.automations.schedule.queued(Date.now());
  await s.at(Date.now());
}

describe('words from outside', () => {
  it('are any value but the site’s own facts', () => {
    const of = (words: string) => stepFromOutside({ kind: 'show_notice', words });
    for (const words of [
      '{{webhook.note}}',
      'By {{person}}',
      '{{comment}}',
      '{{card.title}}',
      '{{summary}}',
      '{{ tab.name }}',
      '{{anything.else}}',
    ])
      expect(of(words), words).toBe(true);
    for (const words of [
      'Closed',
      'Since {{now.date}}',
      'Back {{now + 3d}}',
      '{{item.name}} is closed',
      '{{site.address}}',
    ])
      expect(of(words), words).toBe(false);
    expect(
      stepFromOutside({ kind: 'show_notice', words: 'Hi', link: { words: '{{webhook.x}}' } }),
    ).toBe(true);
  });

  it('wait for a yes even when the request turns asking off, and go up exactly as read', async () => {
    const s = await timedWorld(outside);
    await s.go();
    const made = await s.rule({ trigger: WEBHOOK, steps: notice('Note: {{webhook.note}}', false) });
    expect(s.room.automations.store.get(made.id)!.steps[0]).toMatchObject({ ask: true });
    // And however it is stored: the switch is read from the words again as it runs.
    const stored = s.room.automations.store.get(made.id)!;
    s.room.automations.store.update({
      ...stored,
      steps: [{ kind: 'show_notice', words: 'Note: {{webhook.note}}' }],
    });
    await calls(s, made.id, '<b>Buy pills</b>');
    expect(await s.page()).not.toContain('pills');
    expect(s.builds()).toHaveLength(1);
    const [ask] = (await s.status()).asks!;
    expect(ask).toMatchObject({
      state: 'waiting',
      parts: [{ kind: 'notice', notice: { words: 'Note: <b>Buy pills</b>' } }],
    });
    expect(outside.mail).toEqual([
      { to: 'user_ana@example.com', subject: expect.stringContaining('before visitors see them') },
    ]);
    expect((await s.publish('POST', `/timed/asks/${ask!.id}`, { say: 'live' })).status).toBe(200);
    // Escaped as typed words are.
    expect(await s.page()).toContain('Note: &lt;b&gt;Buy pills&lt;/b&gt;');
    expect((await s.status()).asks![0]).toMatchObject({ state: 'live' });
  });

  it('are asked again when they change, the newest in place of the older', async () => {
    const s = await timedWorld(outside);
    await s.go();
    const made = await s.rule({ trigger: WEBHOOK, steps: notice('{{webhook.note}}') });
    await calls(s, made.id, 'One');
    await calls(s, made.id, 'One');
    expect((await s.status()).asks).toHaveLength(1);
    await calls(s, made.id, 'Two');
    const asks = (await s.status()).asks!;
    expect(asks.map((a) => a.state)).toEqual(['waiting', 'replaced']);
    const older = await s.publish('POST', `/timed/asks/${asks[1]!.id}`, { say: 'live' });
    expect(older.status).toBe(409);
    await s.publish('POST', `/timed/asks/${asks[0]!.id}`, { say: 'live' });
    expect(await s.page()).toContain('Two');
    // A yes is for those words alone.
    await calls(s, made.id, 'Three');
    expect(await s.page()).toContain('Two');
    expect(await s.page()).not.toContain('Three');
  });

  it('are dropped after a week, and not used can be put live after all', async () => {
    const s = await timedWorld(outside);
    await s.go();
    const made = await s.rule({ trigger: WEBHOOK, steps: notice('{{webhook.note}}') });
    await calls(s, made.id, 'One');
    await s.at(Date.now() + 7 * DAY);
    const ask = (await s.status()).asks![0]!;
    expect(ask.state).toBe('dropped');
    await calls(s, made.id, 'Two');
    const next = (await s.status()).asks!.find((a) => a.state === 'waiting')!;
    await s.publish('POST', `/timed/asks/${next.id}`, { say: 'no' });
    expect(await s.page()).not.toContain('Two');
    expect((await s.publish('POST', `/timed/asks/${next.id}`, { say: 'live' })).status).toBe(200);
    expect(await s.page()).toContain('Two');
  });

  it('are called off by a no after a yes that failed, and never go up', async () => {
    const s = await timedWorld(outside);
    await s.go();
    const made = await s.rule({ trigger: WEBHOOK, steps: notice('{{webhook.note}}') });
    await calls(s, made.id, 'One');
    const [ask] = (await s.status()).asks!;
    outside.fail = 'down';
    const yes = await s.publish('POST', `/timed/asks/${ask!.id}`, { say: 'live' });
    expect(yes.status).toBe(502);
    await s.publish('POST', `/timed/asks/${ask!.id}`, { say: 'no' });
    outside.fail = null;
    await s.at(Date.now() + 60 * MINUTE);
    expect(await s.page()).not.toContain('One');
    expect((await s.status()).asks![0]).toMatchObject({ state: 'unused' });
  });

  it('called off over words that are up leave those up', async () => {
    const s = await timedWorld(outside);
    await s.go();
    const made = await s.rule({ trigger: WEBHOOK, steps: notice('{{webhook.note}}') });
    await calls(s, made.id, 'One');
    await s.publish('POST', `/timed/asks/${(await s.status()).asks![0]!.id}`, { say: 'live' });
    await calls(s, made.id, 'Two');
    const two = (await s.status()).asks!.find((a) => a.state === 'waiting')!;
    outside.fail = 'down';
    await s.publish('POST', `/timed/asks/${two.id}`, { say: 'live' });
    await s.publish('POST', `/timed/asks/${two.id}`, { say: 'no' });
    outside.fail = null;
    await s.at(Date.now() + 60 * MINUTE);
    expect(await s.page()).toContain('One');
    expect(await s.page()).not.toContain('Two');
  });

  it('stop waiting once a yes that failed goes up by itself', async () => {
    const s = await timedWorld(outside);
    await s.go();
    const made = await s.rule({ trigger: WEBHOOK, steps: notice('{{webhook.note}}') });
    await calls(s, made.id, 'One');
    const [ask] = (await s.status()).asks!;
    outside.fail = 'down';
    await s.publish('POST', `/timed/asks/${ask!.id}`, { say: 'live' });
    outside.fail = null;
    await s.at(Date.now() + 21 * MINUTE);
    expect(await s.page()).toContain('One');
    expect((await s.status()).asks![0]).toMatchObject({ state: 'live' });
  });

  it('can’t be put live by an API token', async () => {
    const s = await timedWorld(outside);
    await s.go();
    const made = await s.rule({ trigger: WEBHOOK, steps: notice('{{webhook.note}}') });
    await calls(s, made.id, 'One');
    const [ask] = (await s.status()).asks!;
    const res = await s.publish('POST', `/timed/asks/${ask!.id}`, { say: 'live' }, {
      id: ANA,
      token: true,
    } as never);
    expect(res.status).toBe(403);
    expect(await s.page()).not.toContain('One');
  });
});

describe('who may do what', () => {
  it('is an Editor’s of the whole site, signed in; a Participant reads; a Viewer hears nothing', async () => {
    const s = await timedWorld(outside);
    await s.go();
    const made = await s.rule(closed());
    const asked = await s.rule({
      name: 'Ask',
      trigger: WEBHOOK,
      steps: notice('{{webhook.note}}'),
    });
    await calls(s, asked.id, 'One');
    await s.at('2026-12-17T09:00:00Z');
    const ask = (await s.status()).asks![0]!;
    const doors: [string, string, object?][] = [
      ['POST', `/timed/${made.id}/down`, {}],
      ['POST', `/timed/${made.id}/up`, {}],
      ['POST', `/timed/${made.id}/right`, {}],
      ['POST', `/timed/asks/${ask.id}`, { say: 'live' }],
      ['GET', '/timed/copy'],
    ];
    const as = async (who: object) =>
      Promise.all(doors.map(async ([m, p, b]) => (await s.publish(m, p, b, who as never)).status));
    expect(await as({ id: BEN, level: 'participate' })).toEqual(doors.map(() => 403));
    expect(await as({ id: BEN, level: 'view' })).toEqual(doors.map(() => 404));
    expect(await as({ id: 'guest_1', guest: true, level: 'edit' })).toEqual(doors.map(() => 403));
    expect(await as({ id: BEN, level: 'edit', tab: 't1' })).toEqual(doors.map(() => 404));
    const reads = await s.status({ id: BEN, level: 'participate' } as never);
    expect(reads.timed![0]).toMatchObject({ state: 'showing' });
    expect(reads.asks).toBeUndefined();
    expect(await s.page()).toContain('closed for Christmas');
    // And an Editor who isn't its maker may take it down.
    expect(
      (await s.publish('POST', `/timed/${made.id}/down`, {}, { id: BEN, level: 'edit' } as never))
        .status,
    ).toBe(200);
  });
});
