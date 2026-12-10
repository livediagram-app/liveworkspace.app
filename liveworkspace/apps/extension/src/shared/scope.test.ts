import { describe, expect, it } from 'vitest';
import { MY_SPACE, inScope, scopeName, teamForNew } from './scope';

const teams = [{ id: 't1', name: 'Design' }];

describe('scope', () => {
  it('keeps every item for everything, personal ones for My Space, a team’s for that team', () => {
    expect(inScope({ teamId: 't1' }, null)).toBe(true);
    expect(inScope({ teamId: null }, MY_SPACE)).toBe(true);
    expect(inScope({ teamId: 't1' }, MY_SPACE)).toBe(false);
    expect(inScope({ teamId: 't1' }, 't1')).toBe(true);
    expect(inScope({ teamId: null }, 't1')).toBe(false);
  });

  it('names My Space and teams, and nothing for everything or a team left', () => {
    expect(scopeName(null, teams)).toBeNull();
    expect(scopeName(MY_SPACE, teams)).toBe('My Space');
    expect(scopeName('t1', teams)).toBe('Design');
    expect(scopeName('gone', teams)).toBeNull();
  });

  it('makes new items personal in My Space', () => {
    expect(teamForNew(MY_SPACE)).toBeNull();
    expect(teamForNew('t1')).toBe('t1');
    expect(teamForNew(null)).toBeNull();
  });
});
