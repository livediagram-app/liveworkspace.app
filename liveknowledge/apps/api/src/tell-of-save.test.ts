import {
  BOB,
  OWNER,
  TEAM,
  mention,
  person,
  teamNotices,
} from '@liveworkspace/api-core/testing/team-notices-kit';
import { describe, expect, it, vi } from 'vitest';
vi.mock('./person/profiles', () => import('./test-profiles'));
vi.mock('./index-service', async (original) => {
  const { testIndexFor, testRequestGrant } = await import('./test-sqlite-d1');
  return {
    ...(await original<typeof import('./index-service')>()),
    indexFor: testIndexFor,
    requestGrant: testRequestGrant,
  };
});
vi.mock('./email/client', async (original) => ({
  ...(await original<typeof import('./email/client')>()),
  sendEmail: vi.fn(async () => ({ sent: true })),
}));

import {
  withDraftDiscarded,
  withDraftSaved,
  type Element,
  type Tab,
} from '@liveknowledge/document';
import { fakeIndex } from '@liveworkspace/api-core/testing/outbox-kit';
import { drainOutbox } from './document-room/document-outbox';
import { sendEmail } from './email/client';
import { handleDocuments } from './routes/documents';
import { handleInternalItems } from './routes/internal-items';
import { makeTestRouteContext } from './routes/test-route-context';
import { ACCOUNTS_ON, INDEX_ON, stubAccounts } from './test-accounts';
import { clearTestProfiles, setTestProfile } from './test-profiles';
import { sqliteD1 } from './test-sqlite-d1';

// docs/specs/030-knowledgebase/editing.md "Who hears of a comment or an action, and when", through the doors an editor
// uses: the tab's saves, and what they email, notify and put in the Inbox.

const CAROL = 'user_carol';

const kit = teamNotices({
  item: 'document',
  app: 'liveknowledge',
  noun: 'knowledgebase',
  handleItems: handleDocuments,
  handleInternalItems,
  makeTestRouteContext,
  startAccounts: () => {
    const fake = stubAccounts();
    clearTestProfiles();
    return {
      calls: fake.calls,
      teamPeople: fake.teams,
      made: fake.documentCounts,
      email: (who: string, email: string) => fake.emails.set(who, email),
      switches: (who: string, prefs) => fake.settings.set(who, prefs),
      seen: (who: string) => fake.sightings.add(who),
    };
  },
  setProfile: (who: string, name: string) => setTestProfile(who, name),
  startStore: () =>
    sqliteD1({
      ...ACCOUNTS_ON,
      ...INDEX_ON,
      EMAIL: { send: vi.fn(async () => ({ messageId: 'm' })) } as unknown as SendEmail,
      APP_BASE_URL: 'https://app.test',
    }),
  noticeKey: 'ldoc-key',
  sendEmail: vi.mocked(sendEmail),
});

const words = (note?: string) => ({
  blocks: [{ id: 'a', type: 'paragraph', runs: [{ text: 'Hi', ...(note ? { note } : {}) }] }],
});
const comment = (id: string, authorId: string, more: object = {}) => ({
  id,
  text: `over to you @bob ${id}`,
  createdAt: 1,
  authorName: 'X',
  authorColor: '#000000',
  authorId,
  mentions: [mention(BOB)],
  ...more,
});
const note = (more: object = {}) =>
  ({
    id: 'n1',
    type: 'article-note',
    articleNote: 'comment',
    aspectLocked: true,
    x: 0,
    y: 0,
    width: 32,
    height: 32,
    ...more,
  }) as unknown as Element;
const commented = (...comments: object[]) => note({ commentThread: { comments, resolved: false } });
const assigned = (more: object = {}) =>
  note({
    action: {
      id: 'x1',
      name: 'Check the dates',
      description: 'By Friday',
      assignee: { userId: BOB, name: 'Bob' },
      teamId: TEAM,
      assignerId: OWNER,
      assignerName: 'Somebody Else',
      status: 'open',
      createdAt: 1,
      updatedAt: 1,
      due: '2026-12-03',
      tell: { email: true },
      ...more,
    },
  });
const STICKY = {
  id: 'keep',
  type: 'sticky',
  x: 0,
  y: 0,
  width: 10,
  height: 10,
} as unknown as Element;
const page = (elements: Element[], saved: object, draft?: object) =>
  ({
    id: 't1',
    name: 'Page',
    // The sticky keeps a page whose note goes from being an empty one, which a save must ask for.
    elements: elements.some((el) => el.id === 'keep') ? elements : [STICKY, ...elements],
    pages: [{ id: 'p1', orientation: 'portrait', kind: 'article', flow: 'art-1' }],
    articles: { 'art-1': saved, ...(draft ? { draft } : {}) },
    ...(draft ? { draft: { by: 'Owen', at: 1, base: {} } } : {}),
  }) as unknown as Tab;
const draft = (...elements: Element[]) => page(elements, words(), words('n1'));

const put = async (tab: Tab, as = OWNER) => {
  const res = await kit.route('PUT', '/api/documents/d1/tabs/t1', { body: tab, as });
  expect(res.status).toBe(200);
};
const mails = () => kit.sent().map((m) => [m.to, m.kind, m.subject]);
const pushes = () =>
  kit
    .accounts()
    .calls.filter((c) => c.path.replace(/^\//, '') === 'push')
    .flatMap((c) => c.body.notifications as { userId: string; kind: string; title: string }[])
    .map((n) => [n.userId, n.kind, n.title]);
const inbox = async () => {
  const index = fakeIndex();
  await drainOutbox(kit.db().env, 'd1', index.client);
  const { threads = [], actions = [] } = index.collab.at(-1)?.push ?? {};
  return [threads.length, actions.length];
};

const MENTIONED = ['bob@x.test', 'Mentioned', 'Owen mentioned you in Roadmap'];
const MENTIONED_PUSH = [BOB, 'mention', 'Owen mentioned you in Roadmap'];

describe('a mention made in an unsaved page edit', () => {
  it('reaches nobody until Save, then goes once by email, phone and Inbox, however often the page is saved', async () => {
    const held = draft(commented(comment('c1', OWNER)));
    await put(held);
    await put(held);
    expect([mails(), pushes(), await inbox()]).toEqual([[], [], [0, 0]]);
    const saved = withDraftSaved(held);
    await put(saved);
    expect([mails(), pushes(), await inbox()]).toEqual([[MENTIONED], [MENTIONED_PUSH], [1, 0]]);
    await put(saved);
    await put(page(saved.elements, words('n1'), words('n1')));
    await put(saved);
    expect([mails(), pushes()]).toEqual([[MENTIONED], [MENTIONED_PUSH]]);
  });

  it('goes when it is made and saved before the draft was ever stored', async () => {
    await put(withDraftSaved(draft(commented(comment('c1', OWNER)))));
    expect([mails(), pushes()]).toEqual([[MENTIONED], [MENTIONED_PUSH]]);
  });

  it('sends nothing when the edit is thrown away, or the comment removed before Save', async () => {
    const held = draft(commented(comment('c1', OWNER)));
    await put(held);
    await put(withDraftDiscarded(held));
    expect([mails(), pushes(), await inbox()]).toEqual([[], [], [0, 0]]);
    await put(held);
    await put(draft(note()));
    await put(withDraftSaved(draft(note())));
    expect([mails(), pushes(), await inbox()]).toEqual([[], [], [0, 0]]);
  });

  it('goes in its author’s name when a co-editor presses Save', async () => {
    kit
      .accounts()
      .teamPeople.get(TEAM)!
      .push(person('m-carol', CAROL, 'carol@x.test'));
    const held = draft(commented(comment('c1', OWNER)));
    await put(held);
    await put(withDraftSaved(held), CAROL);
    expect([mails(), pushes()]).toEqual([[MENTIONED], [MENTIONED_PUSH]]);
  });

  it('reaches the phone for every comment a long draft held', async () => {
    const held = draft(commented(...Array.from({ length: 7 }, (_, i) => comment(`c${i}`, OWNER))));
    await put(held);
    await put(withDraftSaved(held));
    expect([mails().length, pushes().length]).toEqual([7, 7]);
  });

  it('is held when a comment route takes it on a held note, and goes at Save', async () => {
    const held = draft(commented(comment('c1', OWNER, { mentions: undefined })));
    await put(held);
    const res = await kit.route('POST', '/api/documents/d1/tabs/t1/comments/c1/reply', {
      body: { text: 'and you @bob', mentions: [mention(BOB)] },
    });
    expect(res.status).toBe(201);
    expect([mails(), pushes()]).toEqual([[], []]);
    const { comment: reply } = await res.json<{ comment: object }>();
    await put(
      withDraftSaved(draft(commented(comment('c1', OWNER, { mentions: undefined }), reply))),
    );
    expect([mails(), pushes()]).toEqual([[MENTIONED], [MENTIONED_PUSH]]);
  });
});

describe('a mention on the page as it is saved', () => {
  it('goes at once, while reading and while a draft is open', async () => {
    await put(page([note()], words('n1')));
    await put(page([commented(comment('c1', OWNER))], words('n1')));
    expect(mails()).toEqual([MENTIONED]);
    await put(
      page([commented(comment('c1', OWNER), comment('c2', OWNER))], words('n1'), words('n1')),
    );
    expect([mails(), pushes()]).toEqual([
      [MENTIONED, MENTIONED],
      [MENTIONED_PUSH, MENTIONED_PUSH],
    ]);
  });
});

describe('an action assigned in an unsaved page edit', () => {
  const ASSIGNED = ['bob@x.test', 'ActionAssigned', 'Owen assigned you an action'];
  const ASSIGNED_PUSH = [BOB, 'action', 'Owen assigned you an action in Roadmap'];

  it('reaches its assignee at Save, once, in the assigner’s own name with its due day', async () => {
    const held = draft(assigned());
    await put(held);
    expect([mails(), pushes(), await inbox()]).toEqual([[], [], [0, 0]]);
    const saved = withDraftSaved(held);
    await put(saved);
    await put(saved);
    expect([mails(), pushes(), await inbox()]).toEqual([[ASSIGNED], [ASSIGNED_PUSH], [0, 1]]);
    expect(kit.sent()[0]!.html).toContain('3 December 2026');
    expect(kit.sent()[0]!.html).toContain('By Friday');
  });

  it('tells only the last one it was handed to, and nobody when discarded or removed', async () => {
    kit
      .accounts()
      .teamPeople.get(TEAM)!
      .push(person('m-carol', CAROL, 'carol@x.test'));
    await put(draft(assigned()));
    const handed = draft(assigned({ assignee: { userId: CAROL, name: 'Carol' } }));
    await put(handed);
    await put(withDraftDiscarded(handed));
    await put(handed);
    await put(withDraftSaved(draft(note())));
    expect([mails(), pushes()]).toEqual([[], []]);
    await put(withDraftDiscarded(draft(note())));
    await put(handed);
    await put(withDraftSaved(handed));
    expect(mails()).toEqual([['carol@x.test', 'ActionAssigned', 'Owen assigned you an action']]);
  });

  it('honours the Email switch, and a co-editor’s Save', async () => {
    kit
      .accounts()
      .teamPeople.get(TEAM)!
      .push(person('m-carol', CAROL, 'carol@x.test'));
    const held = draft(assigned({ tell: { email: false }, due: 'soon', description: '' }));
    await put(held);
    await put(withDraftSaved(held), CAROL);
    expect([mails(), pushes()]).toEqual([[], [ASSIGNED_PUSH]]);
  });

  it('never goes in the name of somebody who did not assign it', async () => {
    kit
      .accounts()
      .teamPeople.get(TEAM)!
      .push(person('m-carol', CAROL, 'carol@x.test'));
    await put(draft(assigned()), CAROL);
    await put(withDraftSaved(draft(assigned())), CAROL);
    // Seeded with a create, then saved.
    const seed = draft(note({ ...assigned(), ...commented(comment('c1', OWNER)) }));
    const made = await kit.route('POST', '/api/documents', {
      body: { id: 'd2', name: 'Forged', tabs: [seed] },
      as: CAROL,
    });
    expect(made.status).toBe(201);
    const res = await kit.route('PUT', '/api/documents/d2/tabs/t1', {
      body: withDraftSaved(seed),
      as: CAROL,
    });
    expect(res.status).toBe(200);
    expect(mails()).toEqual([]);
    expect(pushes()).toEqual([]);
  });

  it('tells nobody of one with no team or no name, and a failure is logged, never thrown', async () => {
    await put(withDraftSaved(draft(assigned({ teamId: null }))));
    await put(withDraftSaved(draft(assigned({ id: 'x2', name: '  ' }))));
    await put(withDraftSaved(draft(assigned({ id: 'x3', teamId: 'team9' }))));
    expect([mails(), pushes()]).toEqual([[], []]);
  });
});
