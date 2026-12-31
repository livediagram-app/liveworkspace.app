import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../types';
import { planMemberAddresses } from './intake-members';

// Whose mail a Plan Members address takes (docs/specs/026-plan/email-to-board.md "Which mail is taken"), for a plan in a
// person's own space by either of its names, and one in a team.
type Member = { userId: string | null; email: string; status: string };
let spaces: Record<string, Member[]>;
let down: boolean;

vi.mock('../auth/accounts', () => ({
  accountCredentials: () => ({
    accountsUrl: 'https://accounts.test',
    clientId: 'a',
    clientSecret: 's',
  }),
}));
vi.mock('@liveworkspace/auth-client', async (original) => ({
  ...(await original<typeof import('@liveworkspace/auth-client')>()),
  accountEmails: async (_c: unknown, ids: string[]) =>
    Object.fromEntries(ids.map((id) => [id, `${id}@X.test`])),
  readTeamPeople: async (_c: unknown, id: string) => {
    if (down) throw new Error('accounts down');
    return spaces[id] ? { team: { id, name: id }, members: spaces[id] } : null;
  },
}));

const joined = (userId: string): Member => ({
  userId,
  email: `${userId}@x.test`,
  status: 'joined',
});
const addresses = async (owner: string, team: string | null) => {
  const found = await planMemberAddresses({} as Env, owner, team);
  return found === 'unavailable' ? found : [...found].sort();
};

beforeEach(() => {
  spaces = {};
  down = false;
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('planMemberAddresses', () => {
  it('is the one person of their own space, in both forms, and of one accounts has no record of', async () => {
    expect(await addresses('user_ada', null)).toEqual(['user_ada@x.test']);
    expect(await addresses('user_ada', 'my_user_ada')).toEqual(['user_ada@x.test']);
    spaces.my_user_ada = [joined('user_ada')];
    expect(await addresses('user_ada', 'my_user_ada')).toEqual(['user_ada@x.test']);
  });

  it('is everyone joined, and never whoever made the plan once they are out', async () => {
    const invited = { userId: null, email: 'cy@x.test', status: 'invited' };
    spaces.my_user_ada = [joined('user_bea'), invited];
    expect(await addresses('user_ada', 'my_user_ada')).toEqual(['user_bea@x.test']);
    expect(await addresses('user_ada', 'team_gone')).toEqual([]);
    // Nor for a plan nobody has opened since, which still names no space.
    expect(await addresses('user_ada', null)).toEqual([]);
  });

  it('is nobody for a guest’s, and unavailable while accounts can’t say', async () => {
    expect(await addresses('guest_g', null)).toEqual([]);
    expect(await addresses('guest_g', 'my_guest_g')).toEqual([]);
    down = true;
    expect(await addresses('user_ada', 'my_user_ada')).toBe('unavailable');
  });
});
