import { afterEach, describe, expect, it, vi } from 'vitest';
import { siteWords } from '@livesites/site-views';
import { siteOfStart, siteStartOf } from '@livesites/templates/site';
import type { Env } from '../../types';
import { kitMail } from './kit-mail';
import { siteItemOutline, designTabUrl, siteItemUrl } from './kit-outline';
import { siteText } from './kit-text';
import { siteKit } from './site-kit';
import { ensureSchema } from '../site-room-content';
import { ANA, BEN, box, DOC, roomWorld, type RoomWorld } from './test-automation-world';

// The kit's bindings that reach outside the site's own SQLite (blueprint automations.md "The kit"): the people an
// outline names, a person's email, a rule's messages through the index, and the text Summarise reads.

const people = vi.hoisted(() => ({
  team: null as null | { userId: string | null; name: string | null; status: string }[],
  addresses: new Map<string, string>(),
}));
vi.mock('../../accounts/notify', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../accounts/notify')>()),
  teamPeople: async () => people.team,
  notifyRecipients: async (_env: unknown, ids: readonly string[], setting: string) => {
    asked.push(setting);
    return new Map(
      ids.filter((id) => people.addresses.has(id)).map((id) => [id, people.addresses.get(id)!]),
    );
  },
}));
const asked: string[] = [];

afterEach(() => {
  vi.restoreAllMocks();
  people.team = null;
  people.addresses.clear();
  asked.length = 0;
});

async function started(extra: Partial<Env> = {}): Promise<RoomWorld> {
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  const w = roomWorld(extra);
  await w.create([
    { id: 't1', name: 'Letter', elements: [box('a', 'Checkout')] },
    { id: 't2', name: 'Deck', elements: [box('n', 'Remember')] },
  ]);
  return w;
}

describe('the outline', () => {
  it('names the site, its link, its tabs in order and its owner', async () => {
    const w = await started();
    const env = w.room.requireEnv();
    expect(await siteItemOutline(env, DOC)).toMatchObject({
      name: 'Launch',
      url: 'https://www.livesites.app/site/doc-1',
      ownerId: ANA,
      tabs: [
        { id: 't1', name: 'Letter' },
        { id: 't2', name: 'Deck' },
      ],
      people: [{ id: ANA, name: 'The owner' }],
    });
    expect(siteItemUrl({ ...env, APP_BASE_URL: 'https://x.test/' }, 'a b')).toBe(
      'https://x.test/site/a%20b',
    );
    expect(designTabUrl(env, DOC, 't 2')).toBe('https://www.livesites.app/site/doc-1#t=t%202');
  });

  it("names a team site's joined people, never an invitation, never an address, and not its maker once they left the team", async () => {
    const w = await started();
    w.db.prepare('UPDATE site SET team_id = ?').run('team-1');
    people.team = [
      { userId: BEN, name: 'Ben Okafor', status: 'joined' },
      { userId: 'user_cy', name: null, status: 'joined' },
      { userId: null, name: null, status: 'invited' },
    ];
    const outline = await siteItemOutline(w.room.requireEnv(), DOC);
    expect(outline.people).toEqual([
      { id: BEN, name: 'Ben Okafor' },
      { id: 'user_cy', name: 'Someone' },
    ]);
    expect(JSON.stringify(outline)).not.toContain('@');
  });

  it('answers a site not started as nothing much', async () => {
    const w = roomWorld();
    w.room.bindSite(DOC);
    ensureSchema(w.room);
    expect(await siteItemOutline(w.room.requireEnv(), DOC)).toMatchObject({
      name: 'Untitled',
      ownerId: '',
      tabs: [],
      people: [],
    });
  });
});

describe('the text', () => {
  it('answers one tab’s site as its page titles and section text, every tab’s under its name, and nothing for a tab with no site or one that is gone', async () => {
    const w = await started();
    const site = siteOfStart(siteStartOf('saas')!, 'Harbour');
    await w.create([
      { id: 't1', name: 'Shop', elements: [], site },
      { id: 't2', name: 'Deck', elements: [box('n', 'Remember')] },
    ]);
    const env = w.room.requireEnv();
    const one = await siteText(env, DOC, 't1');
    expect(one).toBe(siteWords(site));
    expect(one).toContain(site.pages[0]!.title);
    const all = await siteText(env, DOC);
    expect(all).toBe(`# Shop\n${one}\n\n# Deck\n`);
    expect(await siteText(env, DOC, 't2')).toBe('');
    expect(await siteText(env, DOC, 'nope')).toBe('');
  });
});

describe('the kit', () => {
  it('runs its own steps, checks its own references and adds no tab', async () => {
    const w = await started();
    const kit = siteKit(w.room)!;
    expect(Object.keys(kit.run).sort()).toEqual([
      'answer_card',
      'change_part',
      'publish_site',
      'put_back',
      'show_notice',
      'show_section',
    ]);
    expect([...(await kit.owns!('section', ['nope']))]).toEqual([]);
    // A site has one tab: no Add a Tab from a Template (docs/specs/013-workspace/automations.md "Steps of its own").
    expect(kit.addTab).toBeUndefined();
  });
});

describe('email to a person', () => {
  const sentTo = (w: { sent: { to: string; html: string }[] }) => w.sent.map((m) => m.to);
  function mailbox() {
    const sent: { to: string; subject: string; html: string }[] = [];
    const EMAIL = {
      send: async (message: { to: string; subject: string; html: string }) => {
        sent.push(message);
        return { messageId: 'm' };
      },
    };
    return { sent, env: { EMAIL } as unknown as Partial<Env> };
  }

  it('goes to their verified address unless they turned assigned-action emails off', async () => {
    const box_ = mailbox();
    const w = await started(box_.env);
    people.addresses.set(ANA, 'ana@example.com');
    const mail = kitMail(w.room.requireEnv(), DOC)!;
    const message = { subject: 'Review finished', body: 'All threads resolved', rule: 'Review' };
    expect(await mail.sendToPerson(ANA, message)).toBe(true);
    expect(sentTo(box_)).toEqual(['ana@example.com']);
    expect(box_.sent[0]!.html).toContain('Launch');
    expect(asked).toEqual(['notifyActionAssigned']);
    // Opted out, or no verified address: nothing is sent, and the step says so.
    expect(await mail.sendToPerson(BEN, message)).toBe(false);
    expect(box_.sent).toHaveLength(1);
  });

  it('is nobody’s without the EMAIL binding', async () => {
    const w = await started();
    expect(kitMail(w.room.requireEnv(), DOC)).toBeNull();
  });
});
