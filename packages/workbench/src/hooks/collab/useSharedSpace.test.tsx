// @vitest-environment jsdom
// Who else is in the open item's space, and which space that is (liveworkspace/docs/specs/003-accounts/own-space.md),
// for its owner, for somebody they let in, for a guest and for a visitor by a link.
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  forgetSpaces,
  saySpaces,
  sayTokenOwnSpace,
  type SpacesHere,
} from '@liveworkspace/ui/own-space';

vi.mock('@liveworkspace/settings-ui/ai-enabled', () => ({ watchAiEnabled: vi.fn() }));
import { watchAiEnabled } from '@liveworkspace/settings-ui/ai-enabled';
import {
  sayItemOwner,
  useAiSourceScope,
  useEditorAiScope,
} from '../../components/ai/ai-source-scope';
import { useSharedSpace } from './useSharedSpace';

const ADA = 'user_ada';
const MINE = `my_${ADA}`;
const here = (over: Partial<SpacesHere> = {}): SpacesHere => ({
  own: null,
  members: 1,
  alone: new Set(),
  myWorksOf: new Set(),
  ...over,
});
const own = { id: MINE, name: 'Ada’s Space', role: 'admin' as const, converted: true };

let items = 0;
type Opened = {
  ownerId?: string;
  teamId?: string | null;
  inSpace?: boolean;
  accountId?: string | null;
};
function open({ ownerId = ADA, teamId = null, inSpace = true, accountId = ADA }: Opened = {}) {
  const itemId = `item_${(items += 1)}`;
  sayItemOwner(itemId, ownerId);
  return renderHook(() => {
    useAiSourceScope({ itemId, teamId, own: inSpace, accountId });
    return { shared: useSharedSpace(teamId), space: useEditorAiScope().spaceId };
  }).result;
}

afterEach(() => {
  cleanup();
  forgetSpaces();
});

describe('the reader’s own item', () => {
  it.each([
    ['a My Work of one', here(), null],
    [
      'a My Work with somebody added',
      here({ own: { ...own, converted: false }, members: 2 }),
      MINE,
    ],
    ['a converted space of one', here({ own }), null],
    ['a converted space of two', here({ own, members: 2 }), MINE],
  ])('in %s', (_what, spaces, shared) => {
    const result = open();
    // Theirs alone until the list says who is in it.
    expect(result.current).toEqual({ shared: null, space: MINE });
    act(() => saySpaces(spaces));
    expect(result.current).toEqual({ shared, space: MINE });
  });

  it('is in the space that is theirs now, once an admin took them out of the last', () => {
    sayTokenOwnSpace({ id: 'space_new', name: 'My Space', role: 'admin' });
    expect(open().current.space).toBe('space_new');
  });

  it('is watched for the AI switch of an ordinary space, and of no My Work', () => {
    open();
    expect(watchAiEnabled).toHaveBeenLastCalledWith(expect.anything(), null);
    act(() => sayTokenOwnSpace(own));
    expect(watchAiEnabled).toHaveBeenLastCalledWith(expect.anything(), MINE);
  });
});

describe('somebody else’s item the reader is in the space of', () => {
  it('is in its owner’s My Work, whose key answers there, and is shared with them', () => {
    // Reached without a link, so the page calls it their own to edit; the space is still Bea's.
    expect(open({ ownerId: 'user_bea' }).current).toEqual({
      shared: 'my_user_bea',
      space: 'my_user_bea',
    });
    saySpaces(here({ own, myWorksOf: new Set(['user_bea']) }));
    expect(open({ ownerId: 'user_bea' }).current.space).toBe('my_user_bea');
  });

  it('is in the reader’s own space when somebody they added made it', () => {
    saySpaces(here({ own, members: 2 }));
    expect(open({ ownerId: 'user_bea' }).current).toEqual({ shared: MINE, space: MINE });
  });

  it('goes by who is in a space it names', () => {
    const result = open({ ownerId: 'user_bea', teamId: 'team_1' });
    expect(result.current.shared).toBe('team_1');
    act(() => saySpaces(here({ alone: new Set(['team_1']) })));
    expect(result.current).toEqual({ shared: null, space: 'team_1' });
  });
});

describe('somebody with no space of their own in it', () => {
  it('is a guest, alone', () => {
    expect(open({ ownerId: 'guest_1', accountId: null }).current).toEqual({
      shared: null,
      space: null,
    });
  });

  it('is a visitor by a link, told by the item alone', () => {
    saySpaces(here({ own, members: 2 }));
    expect(open({ ownerId: 'user_bea', inSpace: false }).current.shared).toBeNull();
    const team = open({ ownerId: 'user_bea', inSpace: false, teamId: 'team_9' });
    expect(team.current.shared).toBe('team_9');
  });
});
