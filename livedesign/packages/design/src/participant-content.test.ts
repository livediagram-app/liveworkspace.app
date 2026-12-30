import { describe, expect, it } from 'vitest';
import type { Element } from './index';

// The participant content rule (docs/specs/013-workspace/share-roles.md "What a Participant changes").
const ME = 'a'.repeat(32);
const box = { x: 10, y: 20, width: 120, height: 80 };

const sticky = (id: string, extra: Record<string, unknown> = {}): Element => ({
  id,
  type: 'sticky',
  ...box,
  label: 'Went well',
  fillColor: '#fef08a',
  ...extra,
});

// docs/specs/013-workspace/share-roles.md: a copy is nobody's addition.
describe('copies drop the adder', () => {
  it("duplicateElements never carries addedBy, so a copy is not the Participant's to delete", async () => {
    const { duplicateElements } = await import('./duplicate');
    const { newElements } = duplicateElements(
      [sticky('s', { addedBy: ME })],
      new Set(['s']),
      10,
      10,
    );
    expect((newElements[0] as { addedBy?: string }).addedBy).toBeUndefined();
    expect(JSON.parse(JSON.stringify(newElements[0]))).not.toHaveProperty('addedBy');
  });
});
