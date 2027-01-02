import { myWorkId } from '@liveworkspace/api-schema/my-work';
import type { TeamClaim } from '@liveworkspace/auth-client';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Bound, SqliteD1, TestElement } from './bindings';
import {
  BOB,
  mention,
  OWNER,
  person,
  teamNotices,
  type NoticeComment,
  type TeamNoticeBindings,
} from './team-notices-kit';

// Who an item in a person's own space tells (liveworkspace/docs/specs/003-accounts/own-space.md "Who is offered, and who
// is told"): the space's people as accounts has them when it is sent, by the rules of any other space. The item is
// `mine`, in the space made for its owner, which Bob and Carol are in and Eve never was.

const CAROL = 'user_carol';
const EVE = 'user_eve';
const SPACE = myWorkId(OWNER);
const SPACE_CLAIM: TeamClaim = { id: SPACE, name: 'Owen’s Space', role: 'member' };
const OWN_CLAIM: TeamClaim = { ...SPACE_CLAIM, role: 'admin', own: true };
const IN_IT = {
  [OWNER]: person('m-owner', OWNER, 'owner@x.test'),
  [BOB]: person('m-bob', BOB, 'bob@x.test'),
  [CAROL]: person('m-carol', CAROL, 'carol@x.test'),
};

export function describeOwnSpaceNotices(
  f: TeamNoticeBindings & {
    testShareLink: Bound<
      [db: SqliteD1, item: string, code: string, level: 'view' | 'participate' | 'edit'],
      unknown
    >;
    /** An element carrying a comment where the product takes one. */
    commented: (comment: NoticeComment) => TestElement;
  },
): void {
  const { item } = f;
  describe('an item in a person’s own space', () => {
    const { db, accounts, sent, route } = teamNotices(f);

    const inside = (...ids: (keyof typeof IN_IT)[]) =>
      accounts().teamPeople.set(
        SPACE,
        ids.map((id) => IN_IT[id]!),
      );
    beforeEach(() => {
      accounts().email(EVE, 'eve@x.test');
      accounts().seen(EVE);
      db()
        .sql.prepare(
          `INSERT INTO test_${f.store ?? item}s (id, owner_id, name, team_id, saved_at, created_at) VALUES (?, ?, ?, ?, 1, 1)`,
        )
        .run('mine', OWNER, 'Garden', SPACE);
      inside(OWNER, BOB, CAROL);
    });

    const claims = (who: string) =>
      who === OWNER ? [OWN_CLAIM] : who === EVE ? [] : [SPACE_CLAIM];
    const comment = (id: string, by: string, mentions: ReturnType<typeof mention>[] = []) => ({
      id,
      text: `look ${id}`,
      createdAt: Date.now(),
      authorName: 'Someone',
      authorColor: '#000',
      authorId: by,
      ...(mentions.length ? { mentions } : {}),
    });
    /** `by` posts a comment that mentions these people. */
    const post = (by: string, ...mentioned: string[]) => postOn('mine', by, ...mentioned);
    async function postOn(id: string, by: string, ...mentioned: string[]) {
      const body = {
        id: 't1',
        name: 'Board',
        elements: [
          f.commented(
            comment(
              'c1',
              by,
              mentioned.map((id) => mention(id)),
            ),
          ),
        ],
      };
      const res = await route('PUT', `/api/${item}s/${id}/tabs/t1`, {
        body,
        as: by,
        teams: claims(by),
      });
      expect(res.status).toBe(200);
    }
    const assign = async (by: string, to: string, more: { code?: string } = {}) =>
      (
        await route('POST', `/api/${item}s/mine/notify-action`, {
          body: { teamId: SPACE, assigneeUserId: to, actionName: 'Ship it' },
          as: by,
          teams: claims(by),
          ...more,
        })
      ).status;
    const emails = () =>
      sent()
        .map(({ to, kind }) => `${to} ${kind}`)
        .sort();
    const pushes = () =>
      accounts()
        .calls.filter((c) => c.path.replace(/^\//, '') === 'push')
        .flatMap((c) => c.body.notifications as { userId: string; kind: string }[])
        .map(({ userId, kind }) => `${userId} ${kind}`)
        .sort();
    const nobody = () => expect([emails(), pushes()]).toEqual([[], []]);

    it('tells a member its owner mentions', async () => {
      await post(OWNER, BOB);
      expect(emails()).toEqual(['bob@x.test Mentioned']);
      expect(pushes()).toEqual([`${BOB} mention`]);
    });

    it('tells its owner and another member, whom a member mentions, once each', async () => {
      await post(BOB, OWNER, CAROL);
      expect(emails()).toEqual(['carol@x.test Mentioned', 'owner@x.test Mentioned']);
      expect(pushes()).toEqual([`${CAROL} mention`, `${OWNER} mention`]);
    });

    it.each([
      ['its owner assigns a member', OWNER, BOB, 'bob@x.test'],
      ['a member assigns its owner', BOB, OWNER, 'owner@x.test'],
      ['a member assigns another', BOB, CAROL, 'carol@x.test'],
    ])('tells whoever an action is for, naming the item, when %s', async (_who, by, to, at) => {
      expect(await assign(by, to)).toBe(202);
      expect(emails()).toEqual([`${at} ActionAssigned`]);
      expect(sent()[0]!.html).toContain('Garden');
      expect(pushes()).toEqual([`${to} action`]);
    });

    it.each([
      ['removed from it', CAROL],
      ['never in it', EVE],
    ])('tells nothing to somebody %s', async (_who, id) => {
      inside(OWNER, BOB);
      await post(OWNER, id);
      expect(await assign(OWNER, id)).toBe(404);
      nobody();
    });

    it('takes no mention and no action from somebody removed, whatever their token still says', async () => {
      inside(OWNER, BOB);
      expect(await assign(CAROL, BOB)).toBe(404);
      await post(CAROL, BOB);
      expect(emails().filter((to) => to.startsWith('bob'))).toEqual([]);
      expect(pushes().filter((to) => to.startsWith(BOB))).toEqual([]);
    });

    it('tells nothing to the person it was made for once they are out of it', async () => {
      inside(BOB, CAROL);
      await post(BOB, OWNER, CAROL);
      expect(await assign(BOB, OWNER)).toBe(404);
      expect(emails().filter((to) => to.includes('Mentioned'))).toEqual(['carol@x.test Mentioned']);
      // The index stand-in lets an item's maker in whatever its space, so what they get as its maker is index-app's
      // push.test.ts and notifier.test.ts to prove.
      expect(pushes().filter((to) => to.endsWith('mention'))).toEqual([`${CAROL} mention`]);
    });

    it.each([
      ['only its owner is in', 'mine', [OWNER]],
      // `solo` names no space, as every item did before its owner's was an ordinary one.
      ['is not an ordinary space yet', 'solo', [OWNER, BOB]],
    ] as const)('tells nobody of a mention in one that %s', async (_what, id, people) => {
      inside(...people);
      await postOn(id, OWNER, BOB);
      nobody();
    });

    it.each(['view', 'participate', 'edit'] as const)(
      'says neither its space nor its people to a visitor by a link to %s',
      async (level) => {
        f.testShareLink(db(), 'mine', 'CODE2345', level);
        const visit = { as: EVE, teams: claims(EVE), code: 'CODE2345' };
        const res = await route('GET', `/api/${item}s/mine`, visit);
        expect(res.status).toBe(200);
        const said = await res.text();
        for (const word of [SPACE, OWNER, BOB, CAROL, 'Owen’s Space'])
          expect(said).not.toContain(word);
        // Assigning to somebody in it is refused in the words of a space that isn't there.
        const asked = (teamId: string) =>
          route('POST', `/api/${item}s/mine/notify-action`, {
            ...visit,
            body: { teamId, assigneeUserId: BOB, actionName: 'Ship it' },
          });
        const [real, made] = [await asked(SPACE), await asked('team_none')];
        expect([real.status, await real.text()]).toEqual([made.status, await made.text()]);
        expect(real.status).toBe(404);
        nobody();
      },
    );
  });
}
