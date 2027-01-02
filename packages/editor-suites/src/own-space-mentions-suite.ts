import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { forgetSpaces, saySpaces, type SpacesHere } from '@liveworkspace/ui/own-space';
import {
  sayItemOwner,
  useAiSourceScope,
} from '@liveworkspace/workbench/components/ai/ai-source-scope';
import { afterEach, beforeEach, describe, expect, it, type Mock } from 'vitest';

export type OwnSpaceMentionsBindings = {
  /** The editor's own hook, on an item that names this space. */
  useMentions: (of: {
    ownerId: string | null;
    teams: readonly { id: string; name: string }[];
    teamId: string | null;
    itemId: string;
  }) => { candidates: readonly { userId: string | null }[]; available: boolean };
  /** The editor's mocked read of a space's people. */
  apiTeamMembers: Mock;
};

const ADA = 'user_ada';
const BEA = 'user_bea';
const CY = 'user_cy';
const SPACE = `my_${ADA}`;
const NAME = 'Ada’s Space';

const member = (userId: string) => ({
  id: `m-${userId}`,
  teamId: SPACE,
  userId,
  email: `${userId}@x.test`,
  role: 'member',
  status: 'joined',
  name: userId.slice(5),
  createdAt: 0,
  updatedAt: 0,
});
const here = (over: Partial<SpacesHere>): SpacesHere => ({
  own: null,
  members: 1,
  alone: new Set(),
  myWorksOf: new Set(),
  ...over,
});
const own = (id: string, converted = true) => ({
  id: `my_${id}`,
  name: id === ADA ? NAME : 'Bea’s Space',
  role: 'admin' as const,
  converted,
});

let items = 0;

/** Who the `@` list offers on an item of Ada's own space (liveworkspace/docs/specs/003-accounts/own-space.md "Who is
 *  offered, and who is told"), to her, to somebody in it, to somebody who isn't and to a visitor by a link. */
export function describeOwnSpaceMentions(f: OwnSpaceMentionsBindings): void {
  /** What `who` is offered on Ada's item, as the api's answer and their token have it. */
  function open(
    who: string | null,
    at: { teamId?: string | null; inSpace?: boolean; teams?: { id: string; name: string }[] },
  ) {
    const { teamId = null, inSpace = true, teams = [] } = at;
    const itemId = `item-${(items += 1)}`;
    // Only its maker is told whose it is.
    sayItemOwner(itemId, who === ADA ? ADA : '');
    return renderHook(() => {
      useAiSourceScope({ itemId, teamId, own: inSpace, accountId: who });
      return f.useMentions({ ownerId: who, teams, teamId, itemId });
    }).result;
  }

  describe('an item in a person’s own space', () => {
    const inIt = [{ id: SPACE, name: NAME }];

    beforeEach(() => {
      f.apiTeamMembers.mockReset().mockResolvedValue([member(ADA), member(BEA), member(CY)]);
    });
    afterEach(() => {
      cleanup();
      forgetSpaces();
    });

    it('offers the person whose it is everyone else in it', async () => {
      saySpaces(here({ own: own(ADA), members: 3 }));
      const mentions = open(ADA, {});
      await waitFor(() =>
        expect(mentions.current.candidates.map((c) => c.userId)).toEqual([BEA, CY]),
      );
      expect(f.apiTeamMembers).toHaveBeenCalledWith(ADA, SPACE);
    });

    it('offers somebody in it the person whose it is, and everyone else', async () => {
      // With a space of their own that others are in, which this item isn't in.
      saySpaces(here({ own: own(BEA), members: 4 }));
      const mentions = open(BEA, { teamId: SPACE, teams: inIt });
      await waitFor(() =>
        expect(mentions.current.candidates.map((c) => c.userId)).toEqual([ADA, CY]),
      );
      expect(f.apiTeamMembers.mock.calls).toEqual([[BEA, SPACE]]);
    });

    it('offers nobody who was removed from it, when it is next opened', async () => {
      saySpaces(here({ own: own(ADA), members: 2 }));
      f.apiTeamMembers.mockResolvedValue([member(ADA), member(CY)]);
      const mentions = open(ADA, {});
      await waitFor(() => expect(mentions.current.candidates.map((c) => c.userId)).toEqual([CY]));
    });

    it.each([
      ['its owner, alone in it', ADA, here({ own: own(ADA) }), {}],
      [
        'its owner, while it isn’t an ordinary space',
        ADA,
        here({ own: own(ADA, false), members: 2 }),
        {},
      ],
      [
        'somebody whose token doesn’t name it yet',
        BEA,
        here({ own: own(BEA), members: 4 }),
        { teamId: SPACE },
      ],
      ['a visitor by a link', CY, here({ own: own(CY), members: 2 }), { inSpace: false }],
      ['a guest', null, here({}), { inSpace: false }],
    ] as const)('offers nobody to %s, and asks for no people', async (_who, who, spaces, at) => {
      saySpaces(spaces);
      const mentions = open(who, at);
      await Promise.resolve();
      expect(mentions.current).toMatchObject({ candidates: [], available: false });
      expect(f.apiTeamMembers).not.toHaveBeenCalled();
    });
  });
}
