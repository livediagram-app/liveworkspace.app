import { describe, expect, it } from 'vitest';
import {
  isOwnerScope,
  isPayerScope,
  organisationIdOf,
  organisationScope,
  parseOwnerScope,
  parsePayerScope,
  personScope,
  sameSpace,
  teamScope,
} from './owner';

describe('an owner', () => {
  it('is written as the index writes a scope', () => {
    expect(personScope('user_ada')).toBe('p:user_ada');
    expect(teamScope('team_1')).toBe('t:team_1');
  });

  it('parses to its kind and id', () => {
    expect(parseOwnerScope('p:user_ada')).toEqual({ kind: 'person', id: 'user_ada' });
    expect(parseOwnerScope('t:0b7a2b6e-3f1c')).toEqual({ kind: 'team', id: '0b7a2b6e-3f1c' });
    expect(parseOwnerScope(`p:${'a'.repeat(128)}`)).not.toBeNull();
  });

  it('is nothing else', () => {
    for (const value of [
      '',
      'p:',
      't:',
      'x:user_ada',
      'user_ada',
      'p:a b',
      'p:a/b',
      'p:a:b',
      'P:user_ada',
      `p:${'a'.repeat(129)}`,
      null,
      undefined,
      7,
      {},
    ]) {
      expect(parseOwnerScope(value)).toBeNull();
      expect(isOwnerScope(value)).toBe(false);
    }
    expect(isOwnerScope('t:team_1')).toBe(true);
  });
});

describe('one space by two names', () => {
  it('is a person’s and the space made for them, and no other two', () => {
    expect(sameSpace('p:user_ada', 't:my_user_ada')).toBe(true);
    expect(sameSpace('t:my_user_ada', 'p:user_ada')).toBe(true);
    expect(sameSpace('t:team_1', 't:team_1')).toBe(true);
    for (const other of [
      't:my_user_bea',
      'p:user_bea',
      't:user_ada',
      'o:user_ada',
      null,
      undefined,
    ])
      expect(sameSpace('p:user_ada', other), String(other)).toBe(false);
    expect(sameSpace(null, null)).toBe(false);
  });
});

describe('an organisation, which pays for its teams (Work Tracker 1540)', () => {
  it('is a payer, never an owner of anything', () => {
    expect(organisationScope('org_1')).toBe('o:org_1');
    expect(organisationIdOf('o:org_1')).toBe('org_1');
    expect(isPayerScope('o:org_1')).toBe(true);
    expect(isOwnerScope('o:org_1')).toBe(false);
    expect(parsePayerScope('o:org_1')).toEqual({ kind: 'organisation', id: 'org_1' });
    expect(parsePayerScope('t:team_1')).toEqual({ kind: 'team', id: 'team_1' });
    for (const value of ['o:', 'o:a b', 'org_1', null]) expect(isPayerScope(value)).toBe(false);
  });
});
