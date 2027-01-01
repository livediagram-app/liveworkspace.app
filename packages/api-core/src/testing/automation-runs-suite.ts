import { RULE_TABS_MAX, TEMPLATE_GONE, tabLimitWords } from '@liveworkspace/automations/room';
import type { TestSocket } from '@liveworkspace/automations/testing/room-world';
import { createHmac } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Bound } from './bindings';
import { DOC, engineStarter, type EngineKit, type EngineWorld } from './automation-world';

const DAY = 24 * 60 * 60_000;

// An item's rules run end to end in its real room, on its alarm (each product's
// docs/specs/013-workspace/automations.md; blueprint automations.md "The engine in the room", "The kit"): the time
// triggers, the shared steps through the app's kit (snapshots, tabs, versions, email, AI), and the Incoming Webhook
// door. A product's test file stands accounts' day of emails in for the one it would ask.
export function describeAutomationRuns(
  kit: EngineKit,
  f: {
    /** What the first tab holds besides its box. */
    more?: () => object[];
    /** How a session joins, where the room asks more of one than a level. */
    connect?: (w: EngineWorld, level: 'edit' | 'view', name: string) => Promise<TestSocket>;
    /** The item's generation, which a revert advances. */
    generation: Bound<[env: object, itemId: string], Promise<number>>;
    /** The code a revert closes every session with. */
    revertedClose: number;
    /** Add a Tab from a Template, where a rule has it: the templates its cases add, the item's word in the limit's
     *  own, and what the added tab must hold. */
    addsTabs: {
      template: string;
      blank: string;
      noun: Parameters<typeof tabLimitWords>[0];
      /** What the limit's words say of it. */
      limit?: string;
      drawn?: (tab: { data: string; count: number }) => void;
    } | null;
    /** The version steps, where a tab keeps versions: their cap, and the words when one is gone or the cap reached. */
    versions: { cap: number; gone: string; full: string } | null;
    /** Whether the summary is asked for with the outline of plain elements. */
    outlines: boolean;
  },
): void {
  const { item, name, tab } = kit;
  const { generation, revertedClose, addsTabs, versions, outlines } = f;
  const { box, roomWorld, started: start, base } = engineStarter(kit, f.more);
  const connect = f.connect ?? (async (w, level, who) => w.connect(level, who));

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  async function started(extra: object = {}): Promise<EngineWorld> {
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    vi.spyOn(console, 'debug').mockImplementation(() => undefined);
    return start(box('a', 'Checkout'), [box('n', 'Remember')], extra);
  }

  const later = (ms: number) => vi.useFakeTimers({ now: Date.now() + ms, toFake: ['Date'] });

  // Run Rule, answered as how it ended and what each line of its run says.
  async function runNow(w: EngineWorld, ruleId: string) {
    const res = await w.send('POST', `${base}/automations/${ruleId}/run`, {});
    const { run } = await res.json<{ run: { result: string; steps: { text: string }[] } }>();
    return { result: run.result, said: run.steps.map((s) => s.text) };
  }

  describe('a Scheduled rule', () => {
    it('wakes the item at its time with nobody in it, and runs once', async () => {
      const w = await started();
      const rule = await w.rule({
        trigger: { kind: 'scheduled', every: 'day', at: '09:00' },
        steps: [{ kind: 'take_snapshot', name: 'Daily {{item.name}}' }],
      });
      const due = w.room.automations.schedule.wakeAt!;
      expect(due).toBeGreaterThan(Date.now());
      expect(due - Date.now()).toBeLessThanOrEqual(DAY);
      // Not yet: an early alarm runs nothing.
      await w.alarm();
      expect(w.runs()).toEqual([]);
      later(due - Date.now() + 1000);
      await w.alarm();
      expect(w.runs()).toMatchObject([{ ruleId: rule.id, result: 'done' }]);
      expect(w.rows('SELECT name, author_name FROM snapshots WHERE item_id = ?', DOC)).toEqual([
        { name: `Daily ${name}`, author_name: rule.name },
      ]);
      // The next day's moment is set, and the same alarm again runs nothing more.
      expect(w.room.automations.schedule.wakeAt!).toBeGreaterThan(due);
      await w.alarm();
      expect(w.runs()).toHaveLength(1);
    });
  });

  describe('Revert to Snapshot', () => {
    it('is the ordinary revert: a safety snapshot, the content back, every session ended, the generation advanced', async () => {
      const w = await started();
      const snap = await w.send('POST', `${base}/snapshots`, { name: 'Clean board' });
      const { snapshot } = await snap.json<{ snapshot: { id: string } }>();
      const rule = await w.rule({
        name: 'Reset Every Night',
        trigger: { kind: 'manual' },
        steps: [{ kind: 'revert_snapshot', snapshot: snapshot.id, name: 'Clean board' }],
      });
      // The item moves on: a tab changed, a tab added.
      await w.saveTab('t1', [box('a', 'Scribbled over'), box('extra')]);
      await w.send('PUT', `${base}/tabs/t3`, { id: 't3', name: 'Scratch', elements: [] });
      // Rules that would hear the revert's rewrites, were they not silent.
      await w.rule({ trigger: { kind: 'tab_removed' } });
      await w.rule({ trigger: { kind: 'edited', minutes: 5 } });
      const before = await generation(w.room.requireEnv(), DOC);
      const open = [await connect(w, 'edit', 'Ana'), await connect(w, 'view', 'Ben')];

      const ran = await runNow(w, rule.id);
      expect(ran.result).toBe('done');
      expect(ran.said).toContain('Reverted to “Clean board”');
      expect(w.rows(`SELECT tab_id FROM ${item}_tabs ORDER BY order_index`)).toEqual([
        { tab_id: 't1' },
        { tab_id: 't2' },
      ]);
      expect(String(w.rows("SELECT data FROM tabs WHERE id = 't1'")[0]!['data'])).toContain(
        'Checkout',
      );
      // The safety snapshot, by Automation with the rule's name.
      expect(
        w.rows("SELECT name, author_name FROM snapshots WHERE kind = 'before-revert'"),
      ).toEqual([{ name: 'Before reverting to "Clean board"', author_name: 'Reset Every Night' }]);
      expect(await generation(w.room.requireEnv(), DOC)).toBe(before + 1);
      for (const ws of open) expect(ws.closed).toEqual([revertedClose, 'snapshot-reverted']);
      // Nothing of the revert reached the other rules.
      expect(w.queued()).toEqual([]);
      expect(w.rows('SELECT * FROM automation_settles')).toEqual([]);
    });

    it('fails the run when the snapshot is gone, and says so on the rule', async () => {
      const w = await started();
      const rule = await w.rule({
        steps: [{ kind: 'revert_snapshot', snapshot: 'gone', name: 'Old' }],
      });
      const ran = await runNow(w, rule.id);
      expect(ran.result).toBe('failed');
      expect(ran.said).toContain('The snapshot is gone');
    });
  });

  if (addsTabs) {
    describe('Add a Tab from a Template', () => {
      it('adds the tab as New Tab makes it, last in order, named by the rule, and tells the room', async () => {
        const w = await started();
        const rule = await w.rule({
          steps: [{ kind: 'add_tab', template: addsTabs.template, name: 'Retro {{now.date}}' }],
        });
        const watcher = await connect(w, 'edit', 'Ana');
        watcher.sent.length = 0;
        expect((await runNow(w, rule.id)).result).toBe('done');
        const tabs = w.rows(
          `SELECT t.id, t.name, t.element_count, dt.order_index FROM tabs t JOIN ${item}_tabs dt ON dt.tab_id = t.id ORDER BY dt.order_index`,
        );
        expect(tabs).toHaveLength(3);
        expect(String(tabs[2]!['name'])).toMatch(/^Retro \d{1,2} \w{3} \d{4}$/);
        const data = String(
          w.rows('SELECT data FROM tabs WHERE id = ?', String(tabs[2]!['id']))[0]!['data'],
        );
        addsTabs.drawn?.({ data, count: Number(tabs[2]!['element_count']) });
        // Everyone with the item open sees it arrive.
        expect(watcher.sent.join('\n')).toContain(`${item}-meta`);
      });

      it('starts a Tab Added rule by Automation only when the rule lets its changes start others', async () => {
        const w = await started();
        await w.rule({ name: 'Hears tabs', trigger: { kind: 'tab_added' } });
        const quiet = await w.rule({
          steps: [{ kind: 'add_tab', template: addsTabs.blank, name: 'Quiet' }],
        });
        await w.send('POST', `${base}/automations/${quiet.id}/run`, {});
        await w.alarm();
        // The rule keeps its changes to itself: the other rule's run is Skipped, and says why.
        expect(w.runs().filter((r) => r['ruleName'] === 'Hears tabs')).toMatchObject([
          { result: 'skipped' },
        ]);
        const loud = await w.rule({
          chain: true,
          steps: [{ kind: 'add_tab', template: addsTabs.blank, name: 'Loud' }],
        });
        await w.send('POST', `${base}/automations/${loud.id}/run`, {});
        await w.alarm();
        expect(
          w
            .runs()
            .filter((r) => r['ruleName'] === 'Hears tabs')
            .map((r) => r['result'])
            .sort(),
        ).toEqual(['done', 'skipped']);
      });

      it('fails the step at the tab limit, and for a template that is gone', async () => {
        const w = await started();
        const gone = await w.rule({ steps: [{ kind: 'add_tab', template: 'no-such', name: 'X' }] });
        expect(await runNow(w, gone.id)).toMatchObject({ result: 'failed' });
        expect((await runNow(w, gone.id)).said).toContain(TEMPLATE_GONE);
        const now = Date.now();
        for (let i = 0; i < RULE_TABS_MAX; i += 1) {
          w.db
            .prepare(
              'INSERT INTO tabs (id, name, data, updated_at, element_count, rev) VALUES (?, ?, ?, ?, 0, 1)',
            )
            .run(`x${i}`, `X ${i}`, '{"elements":[]}', now);
          w.db
            .prepare(
              `INSERT INTO ${item}_tabs (${item}_id, tab_id, order_index, added_at) VALUES (?, ?, ?, ?)`,
            )
            .run(DOC, `x${i}`, 10 + i, now);
        }
        const full = await w.rule({
          steps: [{ kind: 'add_tab', template: addsTabs.blank, name: 'One more' }],
        });
        const refused = await runNow(w, full.id);
        expect(refused.result).toBe('failed');
        expect(refused.said).toContain(tabLimitWords(addsTabs.noun));
        if (addsTabs.limit) expect(tabLimitWords(addsTabs.noun)).toContain(addsTabs.limit);
        expect(w.rows(`SELECT COUNT(*) AS n FROM ${item}_tabs`)[0]!['n']).toBe(RULE_TABS_MAX + 2);
      });
    });
  }

  describe('Incoming Webhook', () => {
    async function hooked(w: EngineWorld) {
      const rule = await w.rule({
        trigger: { kind: 'incoming_webhook' },
        steps: [{ kind: 'take_snapshot', name: 'Before {{webhook.version}}' }],
      });
      const made = await w.send('POST', `${base}/automations/${rule.id}/secret`);
      const { secret } = await made.json<{ secret: string }>();
      return { rule, secret };
    }
    const bytes = (body: unknown) => new TextEncoder().encode(JSON.stringify(body));

    it('takes a call that proves the secret, by Bearer or by signature, and runs the rule', async () => {
      const w = await started();
      const { rule, secret } = await hooked(w);
      const body = bytes({ version: '2.4', tab });
      // Signed as a sender signs: the timestamp, a dot and the exact body.
      const ts = String(Math.floor(Date.now() / 1000));
      const signed = await w.room.incomingHook(DOC, rule.id, {
        body,
        authorization: null,
        signature: `sha256=${createHmac('sha256', secret).update(`${ts}.`).update(body).digest('hex')}`,
        timestamp: ts,
      });
      expect(signed).toMatchObject({ status: 202, body: { queued: 1 } });
      const bearer = await w.room.incomingHook(DOC, rule.id, {
        body: bytes({ version: '2.5' }),
        authorization: `Bearer ${secret}`,
        signature: null,
      });
      expect(bearer).toMatchObject({ status: 202, body: { queued: 1 } });
      await w.alarm();
      expect(w.runs()).toMatchObject([{ result: 'done' }, { result: 'done' }]);
      expect(w.rows('SELECT name FROM snapshots WHERE item_id = ? ORDER BY name', DOC)).toEqual([
        { name: 'Before 2.4' },
        { name: 'Before 2.5' },
      ]);
    });

    it('answers every wrong proof the same 401, and queues nothing', async () => {
      const w = await started();
      const { rule, secret } = await hooked(w);
      const body = bytes({ version: '1' });
      const wrong = [
        { body, authorization: 'Bearer lwh_wrong', signature: null },
        { body, authorization: null, signature: 'sha256=00ff' },
        // A good signature of another body.
        {
          body,
          authorization: null,
          signature: `sha256=${createHmac('sha256', secret).update('{}').digest('hex')}`,
        },
        { body, authorization: null, signature: null },
      ];
      for (const call of wrong)
        expect(await w.room.incomingHook(DOC, rule.id, call)).toMatchObject({
          status: 401,
          body: { error: 'webhook_unauthorized' },
        });
      // An unknown rule, and an item never started, answer as a wrong secret does.
      const good = { body, authorization: `Bearer ${secret}`, signature: null };
      expect(await w.room.incomingHook(DOC, 'nope', good)).toMatchObject({ status: 401 });
      const empty = roomWorld({}, 'doc-2');
      expect(await empty.room.incomingHook('doc-2', rule.id, good)).toMatchObject({ status: 401 });
      expect(empty.rows("SELECT name FROM sqlite_master WHERE type = 'table'")).toEqual([]);
      expect(w.queued()).toEqual([]);
    });

    it('takes the call and runs nothing while the item is put away', async () => {
      const w = await started();
      const { rule, secret } = await hooked(w);
      await w.room.takeStanding(DOC, { archived: true, trashed: false, at: Date.now() });
      const answer = await w.room.incomingHook(DOC, rule.id, {
        body: bytes({}),
        authorization: `Bearer ${secret}`,
        signature: null,
      });
      expect(answer).toMatchObject({ status: 202, body: { queued: 0 } });
      expect(w.queued()).toEqual([]);
    });
  });

  describe('Send Email', () => {
    const mailbox = () => {
      const sent: {
        to: string;
        subject: string;
        html: string;
        headers?: Record<string, string>;
      }[] = [];
      const EMAIL = {
        send: async (message: { to: string; subject: string; html: string }) => {
          sent.push(message);
          return { messageId: 'm' };
        },
      };
      return { sent, env: { EMAIL } };
    };

    it('says email is not set up without the binding', async () => {
      const w = await started();
      const rule = await w.rule({
        steps: [{ kind: 'email', to: { owner: true }, subject: 'Hi', body: 'There' }],
      });
      const ran = await runNow(w, rule.id);
      expect(ran.result).toBe('failed');
      expect(ran.said).toContain('Email isn’t set up here');
    });

    it('emails a typed-in address with the rule’s words, the fixed words and its own unsubscribe link, which works once', async () => {
      const { sent, env } = mailbox();
      const w = await started(env);
      const rule = await w.rule({
        name: 'Weekly Note',
        steps: [
          {
            kind: 'email',
            to: { addresses: ['pat@example.com'] },
            subject: 'News from {{item.name}}',
            body: 'Line one\n<b>Line two</b>',
          },
        ],
      });
      expect((await runNow(w, rule.id)).result).toBe('done');
      await w.settled();
      expect(sent).toHaveLength(1);
      const mail = sent[0]!;
      expect(mail.to).toBe('pat@example.com');
      expect(mail.subject).toBe(`News from ${name}`);
      expect(mail.html).toContain('Line one<br>&lt;b&gt;Line two&lt;/b&gt;');
      expect(mail.html).toContain('Weekly Note');
      const page = /email-optout\?d=doc-1&amp;t=([A-Za-z0-9_-]+)/.exec(mail.html);
      expect(page).not.toBeNull();
      // The door unsubscribes the address; the next run emails nobody.
      expect(await w.room.emailOptOut(DOC, page![1]!)).toBe(true);
      expect(await w.room.emailOptOut(DOC, 'not-a-token')).toBe(false);
      expect((await runNow(w, rule.id)).said.join('\n')).toContain('unsubscribed');
      await w.settled();
      expect(sent).toHaveLength(1);
    });

    it('emails no person without a verified address to send to', async () => {
      const { sent, env } = mailbox();
      const w = await started(env);
      const rule = await w.rule({
        steps: [{ kind: 'email', to: { owner: true }, subject: 'Hi', body: 'There' }],
      });
      // No accounts Worker here, so nobody's address is known.
      expect((await runNow(w, rule.id)).result).toBe('failed');
      expect(sent).toEqual([]);
    });
  });

  if (versions) {
    const { cap, gone, full } = versions;
    describe('Name This Version', () => {
      it('names the run’s tab as it stands, by Automation, and starts no Version Named rule unless it chains', async () => {
        const w = await started();
        await w.rule({ name: 'Hears names', trigger: { kind: 'version_named' } });
        const rule = await w.rule({
          name: 'Weekly Name',
          steps: [{ kind: 'name_version', tab: 't1', name: 'Week of {{now.date}}' }],
        });
        const ran = await runNow(w, rule.id);
        expect(ran.result).toBe('done');
        expect(ran.said.join('\n')).toMatch(
          new RegExp(`Named the current version of ${tab} “Week of `),
        );
        const listed = await (
          await w.send('GET', `${base}/tabs/t1/versions`)
        ).json<{ versions: { name: string | null; author: { name: string } }[] }>();
        expect(listed.versions.filter((v) => v.name)).toMatchObject([
          {
            name: expect.stringMatching(/^Week of /) as string,
            author: { name: 'Automation · Weekly Name' },
          },
        ]);
        await w.alarm();
        expect(w.runs().filter((r) => r['ruleName'] === 'Hears names')).toMatchObject([
          { result: 'skipped' },
        ]);
      });

      it(`fails at the cap of ${cap} named versions`, async () => {
        const w = await started();
        for (let i = 0; i < cap; i += 1) {
          await w.saveTab('t1', [box('a', `Draft ${i}`)]);
          expect((await w.send('POST', `${base}/tabs/t1/versions`, { name: `V${i}` })).status).toBe(
            201,
          );
        }
        await w.saveTab('t1', [box('a', 'One more')]);
        const rule = await w.rule({ steps: [{ kind: 'name_version', tab: 't1', name: 'Over' }] });
        const ran = await runNow(w, rule.id);
        expect(ran.result).toBe('failed');
        expect(ran.said).toContain(full);
      });
    });

    describe('Restore a Version', () => {
      async function named(w: EngineWorld, name: string) {
        const res = await w.send('POST', `${base}/tabs/t1/versions`, { name });
        return (await res.json<{ version: { id: string } }>()).version.id;
      }

      it('restores the named version as the Restore route does, and steps may follow it', async () => {
        const w = await started();
        const version = await named(w, 'Signed off');
        await w.saveTab('t1', [box('a', 'Scribbled over')]);
        const rule = await w.rule({
          steps: [
            { kind: 'restore_version', tab: 't1', version },
            { kind: 'take_snapshot', name: 'After the restore' },
          ],
        });
        const ran = await runNow(w, rule.id);
        expect(ran.result).toBe('done');
        expect(ran.said).toContain(`Restored ${tab} to “Signed off”`);
        expect(String(w.rows("SELECT data FROM tabs WHERE id = 't1'")[0]!['data'])).toContain(
          'Checkout',
        );
        expect(w.rows('SELECT name FROM snapshots WHERE item_id = ?', DOC)).toEqual([
          { name: 'After the restore' },
        ]);
        // A second run finds the tab already matching.
        expect((await runNow(w, rule.id)).said).toContain(`${tab} already matched “Signed off”`);
      });

      it('fails with the version gone once it is unnamed, and lists the rule as needing it', async () => {
        const w = await started();
        const version = await named(w, 'Old');
        const rule = await w.rule({ steps: [{ kind: 'restore_version', tab: 't1', version }] });
        await w.send('PUT', `${base}/tabs/t1/versions/${version}/name`, { name: null });
        const ran = await runNow(w, rule.id);
        expect(ran.result).toBe('failed');
        expect(ran.said).toContain(gone);
        const list = await (
          await w.send('GET', `${base}/automations`)
        ).json<{ rules: { id: string; needs: string[] }[] }>();
        expect(list.rules.find((r) => r.id === rule.id)!.needs.join('\n')).toMatch(/version/i);
      });
    });
  }

  describe('Summarise with AI', () => {
    it('says AI is not set up without the binding', async () => {
      const w = await started();
      const rule = await w.rule({ steps: [{ kind: 'ai', task: 'summarise' }] });
      expect((await runNow(w, rule.id)).said.join('\n')).toContain('AI isn’t set up here');
    });

    if (outlines) {
      it('sends the item’s outline, each tab under its name, and keeps the summary for the steps after', async () => {
        const asked: string[] = [];
        const AI = {
          run: async (_model: string, input: { messages: { content: string }[] }) => {
            asked.push(input.messages.map((m) => m.content).join('\n'));
            return { response: JSON.stringify({ summary: 'Checkout and notes.' }) };
          },
        };
        const w = await started({ AI });
        const rule = await w.rule({
          steps: [
            { kind: 'ai', task: 'summarise' },
            { kind: 'take_snapshot', name: '{{summary}}' },
          ],
        });
        const ran = await runNow(w, rule.id);
        expect(ran, ran.said.join(' | ')).toMatchObject({ result: 'done' });
        expect(asked).toHaveLength(1);
        for (const said of [`# ${tab}`, 'Checkout', '# Deck', 'Remember'])
          expect(asked[0]).toContain(said);
        // Words only: no layouts list, no note on coordinates.
        expect(asked[0]).not.toContain('layouts ');
        expect(w.rows('SELECT name FROM snapshots WHERE item_id = ?', DOC)).toEqual([
          { name: 'Checkout and notes.' },
        ]);
      });
    }
  });
}
