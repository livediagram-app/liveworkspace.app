import { describe, expect, it } from 'vitest';
import { newTeamInput } from './rules';

// New Team's create call (organisations.md), shared by the dialog and the welcome's Team step.
describe('newTeamInput', () => {
  it('makes the team in the organisation it is made from, else in a new one named by the field', () => {
    expect(newTeamInput({ name: 'Ops', organisation: 'Northwind' }, { id: 'o1' })).toEqual({
      name: 'Ops',
      organisationId: 'o1',
    });
    expect(newTeamInput({ name: 'Ops', organisation: 'Northwind' }, null)).toEqual({
      name: 'Ops',
      organisation: 'Northwind',
    });
    expect(newTeamInput({ name: 'Ops', organisation: null }, null)).toEqual({
      name: 'Ops',
      organisation: null,
    });
  });
});
