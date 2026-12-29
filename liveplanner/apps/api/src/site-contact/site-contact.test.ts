// A published livesites Contact form's card (docs/specs/015-api/api.md "Internal", POST /api/internal/site-contact):
// livesites's key, the site owner still an Editor of the whole plan, then one card as the form's.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../types';

const requestGrant = vi.fn<(...a: unknown[]) => unknown>();
vi.mock('../index-service', () => ({ requestGrant: (...a: unknown[]) => requestGrant(...a) }));
const siteContact = vi.fn();
vi.mock('../plan-client', () => ({ planRoom: () => ({ siteContact }) }));

const { handleSiteContact } = await import('./contact-route');
const { answerFields, siteContactCardCreate, sitePerson } = await import('./contact-card');

const env = { LIVEPLANNER_KEY_LIVESITES: 'k-live' } as unknown as Env;
const BODY = {
  owner: 'u1',
  planId: 'p1',
  typeId: 'lead',
  status: 'new',
  title: 'Ada',
  description: 'Message: Two loaves',
  replyTo: 'ada@example.com',
  siteId: 's1',
  siteName: 'Bakery',
};
const post = (body: object = BODY, key = 'k-live') =>
  handleSiteContact(
    new Request('https://planner.internal/api/internal/site-contact', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
    env,
  );

const editor = { ok: true, grant: { level: 'edit', tabId: null } };

beforeEach(() => {
  requestGrant.mockReset().mockResolvedValue(editor);
  siteContact.mockReset().mockResolvedValue('made');
});

describe('POST /api/internal/site-contact', () => {
  it("makes the card when the site's owner edits the whole plan", async () => {
    const res = await post();
    expect(res.status).toBe(201);
    expect(requestGrant).toHaveBeenCalledWith(
      env,
      { kind: 'delegate', personId: 'u1', teams: [] },
      'p1',
      null,
    );
    expect(siteContact).toHaveBeenCalledWith({
      siteId: 's1',
      siteName: 'Bakery',
      typeId: 'lead',
      status: 'new',
      title: 'Ada',
      description: 'Message: Two loaves',
      replyTo: 'ada@example.com',
      answers: [],
    });
  });

  it('passes each answer by label, and refuses a malformed list', async () => {
    const answers = [{ label: 'Message', value: 'Two loaves' }];
    await post({ ...BODY, answers });
    expect((siteContact.mock.calls[0]![0] as { answers: unknown }).answers).toEqual(answers);
    expect((await post({ ...BODY, answers: [{ label: 'Message' }] })).status).toBe(400);
    expect((await post({ ...BODY, answers: 'Two loaves' })).status).toBe(400);
  });

  it('refuses a wrong key before anything else', async () => {
    expect((await post(BODY, 'nope')).status).toBe(401);
    expect(requestGrant).not.toHaveBeenCalled();
  });

  it('refuses an owner who only views, holds one tab, or whose plan is in the Trash', async () => {
    for (const grant of [
      { level: 'view', tabId: null },
      { level: 'edit', tabId: 't1' },
      { level: 'edit', tabId: null, trashed: true },
    ]) {
      requestGrant.mockResolvedValueOnce({ ok: true, grant });
      expect((await post()).status).toBe(403);
    }
    requestGrant.mockResolvedValueOnce({ ok: false, status: 404, error: 'not_found' });
    expect((await post()).status).toBe(403);
    expect(siteContact).not.toHaveBeenCalled();
  });

  it('answers a reach check for the chooser without making a card', async () => {
    const res = await post({ ...BODY, owner: 'u2', check: true });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ reachable: true });
    expect(requestGrant).toHaveBeenCalledWith(
      env,
      { kind: 'delegate', personId: 'u2', teams: [] },
      'p1',
      null,
    );
    expect(siteContact).not.toHaveBeenCalled();
    requestGrant.mockResolvedValueOnce({ ok: true, grant: { level: 'view', tabId: null } });
    expect((await post({ ...BODY, check: true })).status).toBe(403);
  });

  it('refuses a body without a plan, type or column, and says what the room said', async () => {
    expect((await post({ ...BODY, status: '' })).status).toBe(400);
    siteContact.mockResolvedValueOnce('gone');
    expect((await post()).status).toBe(409);
    siteContact.mockResolvedValueOnce('full');
    expect((await post()).status).toBe(413);
  });

  it('drops a reply address that does not read as one', async () => {
    await post({ ...BODY, replyTo: 'not an address' });
    expect((siteContact.mock.calls[0]![0] as { replyTo: unknown }).replyTo).toBeNull();
  });
});

describe('the card', () => {
  it("takes the title on one line, the answers as its description and the visitor's address", () => {
    const made = siteContactCardCreate({
      title: 'Ada\n Lovelace',
      description: 'Message: Hi',
      replyTo: 'ada@example.com',
      typeId: 'lead',
      status: 'new',
    });
    expect(typeof made).not.toBe('string');
    expect((made as { fields: Record<string, unknown> }).fields).toMatchObject({
      title: 'Ada Lovelace',
      status: 'new',
      description: 'Message: Hi',
      fromEmail: 'ada@example.com',
    });
  });
  it('fills the custom fields of the same labels, an email only when it reads as one', () => {
    const custom = [
      { id: 'f-email', label: 'Email', kind: 'email' },
      { id: 'f-message', label: 'Message', kind: 'longtext' },
      { id: 'f-budget', label: 'Budget', kind: 'number' },
    ] as const;
    const made = siteContactCardCreate(
      {
        title: 'Ada',
        description: 'Email: ada@example.com',
        replyTo: null,
        typeId: 'lead',
        status: 'new',
        answers: [
          { label: ' email ', value: 'Ada@Example.com' },
          { label: 'MESSAGE', value: ' Two loaves ' },
          { label: 'Budget', value: '12' },
          { label: 'Phone', value: '0123' },
        ],
      },
      custom,
    );
    const fields = (made as { fields: Record<string, unknown> }).fields;
    expect(fields['f-email']).toBe('ada@example.com');
    expect(fields['f-message']).toBe('Two loaves');
    expect(fields['f-budget']).toBeUndefined();
    expect(answerFields([{ label: 'Email', value: 'nope' }], custom)).toEqual({});
  });

  it('keeps only the description when the answers are too large to keep twice', () => {
    const long = 'é'.repeat(9_000);
    const custom = Array.from({ length: 12 }, (_, i) => ({
      id: `f-a${i}`,
      label: `A${i}`,
      kind: 'longtext' as const,
    }));
    const made = siteContactCardCreate(
      {
        title: 'Ada',
        description: long,
        replyTo: null,
        typeId: 'lead',
        status: 'new',
        answers: custom.map((f) => ({ label: f.label, value: long })),
      },
      custom,
    );
    expect(typeof made).not.toBe('string');
  });

  it("is made by the site's contact form", () => {
    expect(sitePerson('s1', 'Bakery')).toMatchObject({
      id: 'site:s1',
      name: 'Bakery contact form',
    });
  });
});
