import { describe, expect, it } from 'vitest';
import { KINDS } from './kinds';
import { PERSON_TEMPLATES } from './templates';

describe('the ready-made rules', () => {
  it.each(PERSON_TEMPLATES.map((t) => [t.id, t] as const))('%s is a rule the API takes', (_, t) => {
    const { body, picks } = t.build({ tabs: [], people: [], timeZone: 'Europe/London' });
    expect(picks).toEqual([]);
    expect(KINDS.triggers.some((k) => k.kind === body.trigger.kind)).toBe(true);
    for (const step of body.steps)
      expect(KINDS.actions.some((k) => k.kind === step.kind)).toBe(true);
  });

  it('names nobody in an email', () => {
    expect(JSON.stringify(PERSON_TEMPLATES)).not.toContain('item.name');
  });
});
