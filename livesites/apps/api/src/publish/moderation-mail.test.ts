// The owner's email about a hold, a takedown and a restore (docs/specs/040-publishing/abuse.md "What its owner is
// emailed"): once each, in plain words, and never what a report said.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REPORT_REASONS } from '@livesites/api-schema/publish';
import { MAIL_HOLD_MS } from './constants';
import { sendOwedMail } from './moderation-mail';
import { DAY, moderationWorld } from './moderation-world';
import { RegistryCore } from './registry-core';
import { memoryKv, nodeRegistrySql } from './testing';

beforeEach(() => {
  for (const level of ['info', 'warn', 'error'] as const)
    vi.spyOn(console, level).mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('a hold', () => {
  it('by reports emails the owner once, with the kind of reason and nothing of the reports', async () => {
    const w = moderationWorld();
    await w.publish();
    await w.report('spam', { note: 'Note one', email: 'teller@example.org' });
    await w.report('phishing', { note: 'Asks for a login', email: 'second@example.org' });
    expect(w.mail).toEqual([]);
    await w.report('spam');
    expect(w.core.site('s1')?.state).toBe('suspended');
    expect(w.mail).toHaveLength(1);
    const [{ to, subject, html }] = w.mail as [(typeof w.mail)[number]];
    expect(to).toBe('owner@example.com');
    expect(subject).toBe('Harbour & Hearth is on hold');
    for (const said of [
      'phishing or fraud',
      'you can still open and edit it',
      'email you with the outcome',
      'Reply to this email',
      'whatever your notification settings are',
    ])
      expect(html).toContain(said);
    for (const never of ['example.org', 'Note one', 'Asks for', '203.0', 'report', 'three', '3 '])
      expect(html.replace(/<style[\s\S]*?<\/style>|style="[^"]*"|width="\d+"/g, '')).not.toContain(
        never,
      );
    // More reports of a site already held, and the daily run, send nothing else.
    await w.report('malware');
    await sendOwedMail(w.env, w.api);
    expect(w.mail).toHaveLength(1);
  });

  it('by a moderator says the kind given and never the note, and a hold on a held site sends none', async () => {
    const w = moderationWorld({ ABUSE_EMAIL: 'desk@example.com' });
    await w.publish();
    const wrong = await w.moderate({ action: 'hold', reason: 'x', kind: 'nonsense' });
    expect(wrong.status).toBe(400);
    await w.moderate({ action: 'hold', reason: 'Internal words', kind: 'copyright' });
    await w.moderate({ action: 'hold', reason: 'Again' });
    expect(w.mail).toHaveLength(1);
    expect(w.mail[0]!.html).toContain('a concern about copyright');
    expect(w.mail[0]!.html).not.toContain('Internal words');
    expect(w.mail[0]!.replyTo).toBe('desk@example.com');
  });

  it('says it in plain words for every kind, and with none', async () => {
    for (const { id } of [...REPORT_REASONS, { id: undefined }]) {
      const w = moderationWorld();
      await w.publish();
      await w.moderate({ action: 'hold', ...(id ? { kind: id } : {}) });
      expect(w.mail[0]!.html).toContain(id ? 'a concern about ' : 'it may not follow our terms');
      expect(w.mail[0]!.html).not.toContain('undefined');
    }
  });

  it('asks no notification switch', async () => {
    const w = moderationWorld();
    await w.publish();
    await w.moderate({ action: 'hold' });
    expect(w.asked.every((path) => path.endsWith('/emails'))).toBe(true);
    expect(w.asked).toHaveLength(1);
  });

  it('stands when the email can’t go, which the daily run sends once', async () => {
    for (const fault of ['mail', 'accounts'] as const) {
      const w = moderationWorld();
      await w.publish();
      if (fault === 'mail') w.outside.mailFails = true;
      else w.outside.accounts = 503;
      expect((await w.moderate({ action: 'hold' })).status).toBe(200);
      expect(w.core.site('s1')?.state).toBe('suspended');
      expect(w.mail).toEqual([]);
      w.go(DAY);
      expect(await sendOwedMail(w.env, w.api)).toBe(0);
      w.outside.mailFails = false;
      w.outside.accounts = 200;
      w.go(DAY);
      expect(await sendOwedMail(w.env, w.api)).toBe(1);
      expect(await sendOwedMail(w.env, w.api)).toBe(0);
      expect(w.mail).toHaveLength(1);
    }
  });

  it('is emailed once by two senders at once, and again after one that never ended', async () => {
    const w = moderationWorld();
    await w.publish();
    await w.core.moderate('s1', 'hold', null, 'moderator');
    await Promise.all([sendOwedMail(w.env, w.api), sendOwedMail(w.env, w.api, 's1')]);
    expect(w.mail).toHaveLength(1);
    await w.core.moderate('s1', 'restore', null, 'moderator');
    const [owed] = w.core.owedMail(10);
    expect(w.core.claimMail(owed!.id)).toBe(true);
    expect(await sendOwedMail(w.env, w.api)).toBe(0);
    w.go(MAIL_HOLD_MS);
    expect(await sendOwedMail(w.env, w.api)).toBe(1);
  });

  it('that ended before its email went is not written about', async () => {
    const w = moderationWorld();
    await w.publish();
    w.outside.mailFails = true;
    await w.moderate({ action: 'hold' });
    await w.moderate({ action: 'restore' });
    w.outside.mailFails = false;
    await sendOwedMail(w.env, w.api);
    expect(w.mail.map((m) => m.subject)).toEqual(['Harbour & Hearth is back online']);
  });

  it('goes to nobody with no address, a guest’s site or one deleted for good, and is not asked about again', async () => {
    const alone = (over: Partial<ReturnType<typeof moderationWorld>['outside']>) => {
      const w = moderationWorld();
      Object.assign(w.outside, over);
      return w;
    };
    for (const over of [{ addresses: {} }, { owner: 'guest_1' }, { owner: '' }]) {
      const w = alone(over);
      await w.publish();
      await w.moderate({ action: 'hold' });
      expect(w.mail).toEqual([]);
      expect(w.core.owedMail(10)).toEqual([]);
    }
    const gone = moderationWorld();
    await gone.publish();
    await gone.core.moderate('s1', 'hold', null, 'moderator');
    await gone.core.forget('s1');
    expect(gone.core.owedMail(10)).toEqual([]);
  });

  it('waits where nothing can send it', async () => {
    const w = moderationWorld({ EMAIL: undefined });
    await w.publish();
    await w.moderate({ action: 'hold' });
    expect(w.core.owedMail(10)).toHaveLength(1);
    const broken = { ...w.api, owedMail: () => Promise.reject(new Error('down')) };
    const up = moderationWorld();
    expect(await sendOwedMail(up.env, broken)).toBe(0);
  });

  it('counts only the reports since the last restore', async () => {
    const w = moderationWorld();
    await w.publish();
    for (const reason of ['phishing', 'spam', 'spam']) await w.report(reason);
    w.go(1000);
    await w.moderate({ action: 'restore' });
    w.go(1000);
    await w.report('phishing');
    expect(w.core.site('s1')?.state).toBe('live');
    await w.report('spam');
    await w.report('spam');
    expect(w.core.site('s1')?.state).toBe('suspended');
    expect(w.mail.map((m) => m.subject)).toEqual([
      'Harbour & Hearth is on hold',
      'Harbour & Hearth is back online',
      'Harbour & Hearth is on hold',
    ]);
  });
});

describe('a takedown and a restore', () => {
  it('are each emailed, with the domain that went', async () => {
    const w = moderationWorld();
    await w.publish();
    await w.connect();
    await w.moderate({ action: 'hold' });
    await w.moderate({ action: 'take-down', kind: 'impersonation' });
    await w.moderate({ action: 'restore' });
    expect(w.mail.map((m) => m.subject)).toEqual([
      'Harbour & Hearth is on hold',
      'Harbour & Hearth was taken down',
      'Harbour & Hearth is back online',
    ]);
    const [, down, back] = w.mail;
    expect(down!.html).toContain('impersonation');
    expect(down!.html).toContain('it was disconnected from the site');
    expect(down!.html).toContain('to ask for a review');
    expect(back!.html).toContain('The takedown of');
    expect(back!.html).toContain('https://www.livesites.app/live/harbour/');
    expect(back!.html).toContain('Add it again in the Publish panel');
    expect(w.core.site('s1')?.domain).toBeNull();
    // A restore of a site that is live changes nothing, and says nothing.
    await w.moderate({ action: 'restore' });
    expect(w.mail).toHaveLength(3);
  });

  it('of a site that was unpublished says it still is', async () => {
    const w = moderationWorld();
    await w.publish();
    await w.core.unpublish('s1');
    await w.moderate({ action: 'hold' });
    await w.moderate({ action: 'restore' });
    expect(w.core.site('s1')?.state).toBe('unpublished');
    expect(w.mail.at(-1)!.subject).toBe('Harbour & Hearth can be published again');
    expect(w.mail.at(-1)!.html).toContain('The hold on');
    expect(w.mail.at(-1)!.html).not.toContain('Publish panel');
  });
});

it('nobody is emailed about what was done before these emails were', async () => {
  const sql = nodeRegistrySql();
  sql.script(
    `CREATE TABLE moderation (id INTEGER PRIMARY KEY, site_id TEXT NOT NULL, action TEXT NOT NULL, reason TEXT,
       by TEXT NOT NULL, at INTEGER NOT NULL);
     INSERT INTO moderation (site_id, action, by, at) VALUES ('s1', 'hold', 'automatic', 1);`,
  );
  const core = new RegistryCore(sql, memoryKv().kv, 'livesites.app', () => 2);
  expect(core.owedMail(10)).toEqual([]);
  expect(core.moderationOf('s1')).toHaveLength(1);
});
