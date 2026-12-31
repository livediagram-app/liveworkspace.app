import { describe, expect, it } from 'vitest';
import { summaryOffered } from './form-responses';

// The Summary changes nothing, so it is gated on reach, not on role: an Editor's, a Participant's and a Viewer's
// session all come here with `tabScope` null and are offered it alike.
describe('summaryOffered', () => {
  it('is there for every role once responses have somewhere to go', () => {
    expect(summaryOffered({ id: 'board' }, null)).toBe(true);
  });
  it('is not there while responses go nowhere, nor through a link to this one tab', () => {
    expect(summaryOffered(null, null)).toBe(false);
    expect(summaryOffered(undefined, null)).toBe(false);
    expect(summaryOffered({ id: 'board' }, 'form-tab')).toBe(false);
  });
});
