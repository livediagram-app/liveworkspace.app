import { describe, expect, it } from 'vitest';
import { myWorkId, myWorkOwner } from './my-work';

describe('My Work ids', () => {
  it('names its owner and back', () => {
    expect(myWorkId('user_1')).toBe('my_user_1');
    expect(myWorkOwner('my_user_1')).toBe('user_1');
  });

  it('is nobody’s for any other space, or none', () => {
    for (const id of ['team_1', 'my_', '', null, undefined]) expect(myWorkOwner(id)).toBeNull();
  });
});
