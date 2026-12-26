import { describe, expect, it } from 'vitest';
import { validateFields, validateVotes } from './fields';
import {
  isIdentityPersonId,
  itemPersonId,
  mayHoldOwnerIds,
  publicPersonId,
  teamMemberPersonOf,
  withPublicPeople,
} from './person';
import { carriedTimeValue, readTimeOp } from './time-tracking';

describe('isIdentityPersonId', () => {
  it('knows a hashed person id from a custom or an example one', async () => {
    expect(isIdentityPersonId(await itemPersonId('user_1'))).toBe(true);
    expect(isIdentityPersonId('n-casey')).toBe(false);
    expect(isIdentityPersonId('example-maya')).toBe(false);
    expect(isIdentityPersonId('ABCDEF0123456789abcdef01')).toBe(false);
  });
});

describe('itemPersonId', () => {
  it('is stable, 24 hex characters, and hides the owner id', async () => {
    const a = await itemPersonId('guest-123');
    expect(a).toMatch(/^[0-9a-f]{24}$/);
    expect(await itemPersonId('guest-123')).toBe(a);
    expect(await itemPersonId('guest-124')).not.toBe(a);
    expect(a).not.toContain('guest');
  });
});

// docs/specs/013-workspace/share-roles.md "Ids a Viewer sees".
describe('publicPersonId', () => {
  it("makes an account's or a guest's own id the one the person's cards carry, and leaves any other", async () => {
    for (const id of ['user_1', 'guest_00000000-0000-4000-8000-000000000001'])
      expect(publicPersonId(id)).toBe(await itemPersonId(id));
    expect(publicPersonId('user_1')).not.toBe(publicPersonId('user_2'));
    for (const id of ['n-casey', 'agent-1', await itemPersonId('user_1')])
      expect(publicPersonId(id)).toBe(id);
  });

  it('is what a person, a list of people and a time entry are written under', async () => {
    const id = await itemPersonId('user_1');
    const sam = { id: 'user_1', name: 'Sam', color: '#123456' };
    expect(validateFields({ assignee: sam }, 'patch')).toMatchObject({
      fields: { assignee: { ...sam, id } },
    });
    expect(validateVotes({ user_1: 2, p2: 1 })).toEqual({ [id]: 2, p2: 1 });
    const entry = { id: 'entry001', by: 'user_1', minutes: 5, at: 1 };
    expect(readTimeOp({ op: 'put', entry, person: sam })).toEqual({
      op: 'put',
      entry: { ...entry, by: id },
      person: { ...sam, id },
    });
    const { name, color } = sam;
    expect(
      carriedTimeValue({ people: { user_1: { name, color } }, entries: [entry], running: [] }),
    ).toEqual({ people: { [id]: { name, color } }, entries: [{ ...entry, by: id }], running: [] });
  });
});

describe('withPublicPeople', () => {
  it('names every person in stored fields under their public id, and touches nothing else', async () => {
    const id = await itemPersonId('user_1');
    const sam = { id: 'user_1', name: 'Sam', color: '#123456' };
    const row = { id: 'entry001', by: 'user_1', minutes: 5, at: 1 };
    const time = {
      people: { user_1: { name: 'Sam', color: '#123456' } },
      entries: [row],
      running: [],
    };
    const fields = {
      title: 'user_1',
      assignee: sam,
      'f-team': [sam],
      votes: { user_1: 2, p2: 1 },
      'f-time': time,
    };
    expect(withPublicPeople(fields as never)).toEqual({
      title: 'user_1',
      assignee: { ...sam, id },
      'f-team': [{ ...sam, id }],
      votes: { [id]: 2, p2: 1 },
      'f-time': {
        people: { [id]: { name: 'Sam', color: '#123456' } },
        entries: [{ ...row, by: id }],
        running: [],
      },
    });
    expect(mayHoldOwnerIds(JSON.stringify(fields))).toBe(true);
    const plain = { title: 'A', assignee: { ...sam, id }, labels: ['x'] };
    expect(withPublicPeople(plain)).toBe(plain);
    expect(mayHoldOwnerIds(JSON.stringify(plain))).toBe(false);
  });
});

describe('teamMemberPersonOf', () => {
  const colour = (name: string) => `c-${name}`;
  const member = { userId: 'user_1', email: 'sam@example.com', name: 'Sam Lee', status: 'joined' };

  it('names a joined member as items do, coloured by the rule given', async () => {
    expect(await teamMemberPersonOf(member, colour)).toEqual({
      id: await itemPersonId('user_1'),
      name: 'Sam Lee',
      color: 'c-Sam Lee',
    });
  });

  it('falls back to the address, and leaves out invites, the account-less and the nameless', async () => {
    expect((await teamMemberPersonOf({ ...member, name: null }, colour))?.name).toBe('sam');
    expect(await teamMemberPersonOf({ ...member, status: 'invited' }, colour)).toBeNull();
    expect(await teamMemberPersonOf({ ...member, userId: null }, colour)).toBeNull();
    expect(await teamMemberPersonOf({ ...member, name: null, email: null }, colour)).toBeNull();
  });
});
