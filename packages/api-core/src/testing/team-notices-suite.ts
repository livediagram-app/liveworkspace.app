import { describe, expect, it } from 'vitest';
import type { Bound, CpuClock, SqliteD1, TestElement, TestEnv } from './bindings';
import {
  BOB,
  mention,
  OWNER,
  person,
  TEAM,
  TEAM_CLAIM,
  teamNotices,
  type NoticeComment,
  type TeamNoticeBindings,
} from './team-notices-kit';

// The five notification emails that ride on liveworkspace (docs/specs/014-identity/profile-and-email-notifications.md):
// the tenth item and the first share link (milestones, claimed once at accounts), someone joining a shared item (the
// index's notice, throttled in the item), an action assigned and a mention (the item's team at accounts, claimed once in
// the item, capped per sender). Addresses and switches are accounts'; nothing is kept in D1.
export function describeTeamNotices(
  f: TeamNoticeBindings & {
    cpu: CpuClock;
    /** The email a joined item's owner gets, and the switch that stops it. */
    joinedKind: string;
    joinSwitch: string;
    notifyMilestone: Bound<[env: TestEnv, person: string], Promise<unknown>>;
    /** The item goes under the product's own word for it in the store. */
    notifyMentions: Bound<[env: TestEnv, mention: unknown], Promise<unknown>>;
    testShareLink: Bound<
      [db: SqliteD1, item: string, code: string, level: 'view' | 'participate' | 'edit'],
      unknown
    >;
    /** An element carrying a comment where the product takes one: its own thread, or a Sheet's cell in liveplanner,
     *  whose canvas elements take none (docs/specs/026-plan/plan-mode.md). */
    commented: (comment: NoticeComment) => TestElement;
  },
): void {
  const { item, app, noun, joinedKind, joinSwitch } = f;
  const store = f.store ?? item;
  describe('team notices', () => {
    const { db, accounts, sent, route, notice, assign } = teamNotices(f);
    const trimmed = (path: string) => path.replace(/^\//, '');
    const paths = () => accounts().calls.map((c) => trimmed(c.path));

    describe('the tenth item (milestone)', () => {
      it('celebrates the tenth item once, on its create', async () => {
        accounts().made.set(OWNER, 10);
        const res = await route('POST', `/api/${item}s`, { body: { id: 'p10', name: 'Tenth' } });
        expect(res.status).toBe(201);
        await f.notifyMilestone(db().env, OWNER);
        expect(sent()).toEqual([
          expect.objectContaining({
            to: 'owner@x.test',
            kind: 'Milestone',
            subject: `You’ve made 10 ${noun}s on ${app}`,
          }),
        ]);
        // Asked only up to the milestone, however many items they have.
        expect(paths().filter((path) => path === 'index/count')).toHaveLength(2);
      });

      it('says nothing before the tenth, or to someone who turned milestones off', async () => {
        accounts().made.set(OWNER, 9);
        await f.notifyMilestone(db().env, OWNER);
        accounts().made.set(OWNER, 10);
        accounts().switches(OWNER, { all: { notifyMilestones: false }, app: {} });
        await f.notifyMilestone(db().env, OWNER);
        expect(sent()).toEqual([]);
        // Turned off is not claimed: turning it back on still celebrates.
        expect(paths().includes('milestones/claim')).toBe(false);
      });

      it('never for a guest', async () => {
        accounts().made.set('guest_x', 10);
        await f.notifyMilestone(db().env, 'guest_x');
        expect(accounts().calls).toEqual([]);
      });
    });

    describe('the first share link (milestone)', () => {
      it('celebrates the first link someone makes, once', async () => {
        expect((await notice('d1', { type: 'shared', actorId: OWNER })).status).toBe(202);
        expect((await notice('solo', { type: 'shared', actorId: OWNER })).status).toBe(202);
        expect(sent()).toEqual([
          expect.objectContaining({ to: 'owner@x.test', kind: 'FirstShare' }),
        ]);
      });

      it('refuses a notice it cannot read, and a caller without the key', async () => {
        expect((await notice('d1', { type: 'shared' })).status).toBe(400);
        const res = await f.handleInternalItems(
          new Request('https://api.test/api/internal/items/d1/notices', {
            method: 'POST',
            headers: { Authorization: 'Bearer nope' },
            body: '{}',
          }),
          db().env,
        );
        expect(res.status).toBe(401);
        expect(sent()).toEqual([]);
      });
    });

    describe('someone joined my item', () => {
      it('tells the owner who opened their item, once a window, never about a guest or themselves', async () => {
        await notice('d1', { type: 'joined', personId: 'guest_x', level: 'view' });
        await notice('d1', { type: 'joined', personId: OWNER, level: 'edit' });
        await notice('d1', { type: 'joined', personId: BOB, level: 'edit' });
        await notice('d1', { type: 'joined', personId: 'user_carol', level: 'view' });
        expect(sent()).toEqual([
          expect.objectContaining({
            to: 'owner@x.test',
            kind: joinedKind,
            subject: `Bob opened one of your ${noun}s`,
          }),
        ]);
        expect(sent()[0]!.html).toContain('Roadmap');
      });

      it("respects the owner's switch, kept for its app", async () => {
        accounts().switches(OWNER, { all: {}, app: { [joinSwitch]: false } });
        await notice('d1', { type: 'joined', personId: BOB, level: 'edit' });
        expect(sent()).toEqual([]);
        expect(
          accounts().calls.find((c) => trimmed(c.path) === 'settings/notify')?.body,
        ).toMatchObject({
          app: `${app}.app`,
          keys: [joinSwitch],
        });
      });
    });

    describe('an action assigned', () => {
      it('emails the teammate once, naming the item they can open', async () => {
        expect((await assign({ assigneeUserId: BOB })).status).toBe(202);
        expect((await assign({ assigneeUserId: BOB })).status).toBe(202);
        expect(sent()).toEqual([
          expect.objectContaining({
            to: 'bob@x.test',
            kind: 'ActionAssigned',
            subject: 'Owen assigned you an action',
          }),
        ]);
        expect(sent()[0]!.html).toContain(`https://app.test/${item}/d1`);
        expect(sent()[0]!.html).toContain('Roadmap');
      });

      it('reaches an invited teammate at their invite address', async () => {
        expect((await assign({ assigneeMemberId: 'm-inv' })).status).toBe(202);
        expect(sent()).toEqual([
          expect.objectContaining({ to: 'inv@x.test', kind: 'ActionAssigned' }),
        ]);
      });

      it('names no item the assignee cannot open', async () => {
        const res = await route('POST', `/api/${item}s/solo/notify-action`, {
          body: { teamId: TEAM, assigneeUserId: BOB, actionName: 'Ship it' },
        });
        expect(res.status).toBe(202);
        expect(sent()[0]!.html).not.toContain('Solo');
        expect(sent()[0]!.html).toContain(`You can’t open its ${noun} yet`);
      });

      it('respects the assignee’s switch', async () => {
        accounts().switches(BOB, { all: { notifyActionAssigned: false }, app: {} });
        expect((await assign({ assigneeUserId: BOB })).status).toBe(202);
        expect(sent()).toEqual([]);
      });

      it('refuses a teammate who can open the item but not edit it, and takes an edit link', async () => {
        // Assigning is an edit (assigned-actions.md §2, §7): a view grant must not send email in anyone's name.
        accounts().teamPeople.set(TEAM, [
          ...accounts().teamPeople.get(TEAM)!,
          person('m-carol', 'user_carol', 'carol@x.test'),
        ]);
        f.testShareLink(db(), 'solo', 'view-code', 'view');
        f.testShareLink(db(), 'solo', 'part-code', 'participate');
        f.testShareLink(db(), 'solo', 'edit-code', 'edit');
        const assignWith = (code: string) =>
          route('POST', `/api/${item}s/solo/notify-action`, {
            body: { teamId: TEAM, assigneeUserId: BOB, actionName: 'Ship it' },
            as: 'user_carol',
            code,
          });
        expect((await assignWith('view-code')).status).toBe(403);
        expect((await assignWith('part-code')).status).toBe(403);
        expect(sent()).toEqual([]);
        expect((await assignWith('edit-code')).status).toBe(202);
        expect(sent()).toEqual([
          expect.objectContaining({ to: 'bob@x.test', kind: 'ActionAssigned' }),
        ]);
      });

      it('refuses a stranger, a team the caller is not in, an API token and a bad body', async () => {
        expect((await assign({ assigneeUserId: 'user_stranger' })).status).toBe(404);
        expect((await assign({ assigneeUserId: OWNER })).status).toBe(404);
        expect((await assign({ assigneeUserId: BOB }, { teams: [] })).status).toBe(404);
        expect((await assign({ assigneeUserId: BOB }, { token: true })).status).toBe(403);
        expect((await assign({ assigneeUserId: BOB, actionName: 'x'.repeat(201) })).status).toBe(
          400,
        );
        expect(
          (await assign({ assigneeUserId: BOB }, { as: 'user_carol', teams: TEAM_CLAIM })).status,
        ).toBe(404);
        expect(sent()).toEqual([]);
      });
    });

    describe('a mention', () => {
      it("a tab save's new comment emails who it mentions; the next save sends nothing more", async () => {
        const comment = {
          id: 'c1',
          text: 'over to you @bob',
          createdAt: Date.now(),
          authorName: 'Owen',
          authorColor: '#000',
          authorId: OWNER,
          mentions: [mention(BOB)],
        };
        const el = f.commented(comment);
        const put = () =>
          route('PUT', `/api/${item}s/d1/tabs/t1`, {
            body: { id: 't1', name: 'Board', elements: [el] },
          });
        expect((await put()).status).toBe(200);
        expect((await put()).status).toBe(200);
        expect(sent()).toEqual([expect.objectContaining({ to: 'bob@x.test', kind: 'Mentioned' })]);
      });

      // docs/specs/012-collaboration/comment-mentions.md, docs/specs/014-identity/phone-notifications.md: a person's
      // alone. An assistant's comment reaches nobody's mail or phone.
      it('a posted comment emails and pushes to who it mentions, and an API token’s to nobody', async () => {
        const first = {
          id: 'c1',
          text: 'first',
          createdAt: 1,
          authorName: 'Owen',
          authorColor: '#000',
        };
        const body = {
          id: 't1',
          name: 'Board',
          elements: [f.commented({ ...first, authorId: OWNER })],
        };
        expect((await route('PUT', `/api/${item}s/d1/tabs/t1`, { body })).status).toBe(200);
        const reply = (token: boolean) =>
          route('POST', `/api/${item}s/d1/tabs/t1/comments/c1/reply`, {
            body: { text: 'over to you @bob', mentions: [mention(BOB)] },
            token,
          });
        const pushes = () => accounts().calls.filter((c) => c.path.replace(/^\//, '') === 'push');
        expect((await reply(true)).status).toBe(201);
        expect([sent(), pushes()]).toEqual([[], []]);
        expect((await reply(false)).status).toBe(201);
        expect(sent()).toEqual([expect.objectContaining({ to: 'bob@x.test', kind: 'Mentioned' })]);
        expect(JSON.stringify(pushes().map((c) => c.body))).toContain(BOB);
      });

      it('only from a joined member of the item’s own team, and only to its people', async () => {
        const c = {
          id: 'c',
          text: 'hi',
          createdAt: 1,
          authorName: 'C',
          authorColor: '#000',
          mentions: [mention(BOB)],
        };
        await f.notifyMentions(db().env, {
          [store]: { id: 'd1', name: 'Roadmap', teamId: TEAM },
          authorId: 'user_carol',
          comments: [c],
        });
        await f.notifyMentions(db().env, {
          [store]: { id: 'solo', name: 'Solo', teamId: null },
          authorId: OWNER,
          comments: [c],
        });
        expect(sent()).toEqual([]);
      });

      it('holds a sender to the hourly cap', async () => {
        const people = Array.from({ length: 70 }, (_, i) =>
          person(`m-${i}`, null, `p${i}@x.test`, 'invited'),
        );
        accounts().teamPeople.set(TEAM, [person('m-owner', OWNER, 'owner@x.test'), ...people]);
        const comments = Array.from({ length: 4 }, (_, i) => ({
          id: `c${i}`,
          text: 'all of you',
          createdAt: 1,
          authorName: 'Owen',
          authorColor: '#000',
          mentions: people.slice(i * 20, i * 20 + 20).map((p) => mention(null, p.id)),
        }));
        await f.notifyMentions(db().env, {
          [store]: { id: 'd1', name: 'Roadmap', teamId: TEAM },
          authorId: OWNER,
          comments,
        });
        expect(sent()).toHaveLength(60);
      });

      // Mentions ride on every comment and save: however many comments and people, one team read, one address read
      // and one switch read, and the claims are the item's own SQLite.
      it('stays cheap: a constant number of calls, within budget, for the most a save can mention', async () => {
        const people = Array.from({ length: 20 }, (_, i) =>
          person(`m-${i}`, `user_p${i}`, `p${i}@x.test`),
        );
        for (const p of people) accounts().email(p.userId!, p.email);
        accounts().teamPeople.set(TEAM, [person('m-owner', OWNER, 'owner@x.test'), ...people]);
        const comments = Array.from({ length: 3 }, (_, i) => ({
          id: `c${i}`,
          text: 'all of you',
          createdAt: 1,
          authorName: 'Owen',
          authorColor: '#000',
          mentions: people.map((p) => mention(p.userId)),
        }));
        const started = f.cpu.cpuNowMs();
        await f.notifyMentions(db().env, {
          [store]: { id: 'd1', name: 'Roadmap', teamId: TEAM },
          authorId: OWNER,
          comments,
        });
        const took = f.cpu.cpuNowMs() - started;
        expect(sent()).toHaveLength(60);
        // The sender's email allowance is liveworkspace's (liveworkspace/docs/specs/011-workbench/workbench.md): one call however many are
        // mentioned.
        expect(paths().sort()).toEqual(['allowance', 'emails', 'settings/notify', 'teams/members']);
        expect(took).toBeLessThan(f.cpu.cpuBudgetMs(250));
      });
    });
  });
}
