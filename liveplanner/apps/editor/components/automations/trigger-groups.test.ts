import { describe, expect, it } from 'vitest';
import { TRIGGER_LINES } from './trigger-groups';

describe('On a Date’s line', () => {
  it('does not say once only, since the day may come every year', () => {
    expect(TRIGGER_LINES.on_date).toContain('once or every year');
  });
});
