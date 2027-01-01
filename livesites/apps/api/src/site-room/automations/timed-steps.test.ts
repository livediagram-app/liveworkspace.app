// Which step of a rule sends what it puts up (docs/specs/040-publishing/blueprints/timed-changes.md "The steps"): the
// last one that is sure to run, so a notice and its parts are one publish.
import { describe, expect, it } from 'vitest';
import type { ItemPart } from '@liveworkspace/automations/item';
import { moreComes } from './timed-steps';

const notice: ItemPart = { kind: 'show_notice', words: 'a' };
const part: ItemPart = { kind: 'change_part', section: 's', node: 'n', text: 'b' };
const old: ItemPart = { kind: 'show_section', section: 's', show: true };
const email: ItemPart = { kind: 'email' };
const comes = (steps: ItemPart[], step: ItemPart) => moreComes({ steps }, step);

describe('what goes up together', () => {
  it('waits for the next step that is sure to put something up', () => {
    expect(comes([notice, email, part], notice)).toBe(true);
    expect(comes([notice, email, part], part)).toBe(false);
    expect(comes([notice, { ...old, live: true }], notice)).toBe(true);
    // A rule made before changes the draft: nothing to wait for.
    expect(comes([notice, old], notice)).toBe(false);
  });

  it('never waits past a Wait, or for steps that may not run', () => {
    expect(comes([notice, { kind: 'wait', hours: 1 }, part], notice)).toBe(false);
    expect(comes([notice, { kind: 'if', then: [part], else: [] }], notice)).toBe(false);
    expect(comes([{ kind: 'if', then: [notice, part], else: [] }], notice)).toBe(true);
    expect(comes([{ kind: 'if', then: [notice], else: [email] }, part], notice)).toBe(true);
  });
});
