import { describe, expect, it } from 'vitest';
import { RESPONSE_BODY_BYTES } from '@liveplanner/forms';
import { MAX_BODY_BYTES, writeBodyCap } from './limits';

// docs/specs/030-forms/forms.md "Abuse and limits": the worker reads no more of a form's response than one may hold.
describe('a form response at the worker’s gate', () => {
  it('has its own small cap, and a report on the form the usual one', () => {
    expect(writeBodyCap('POST', 4, 'forms', 'responses')).toBe(RESPONSE_BODY_BYTES);
    expect(writeBodyCap('POST', 4, 'forms', 'report')).toBe(MAX_BODY_BYTES);
  });
});
