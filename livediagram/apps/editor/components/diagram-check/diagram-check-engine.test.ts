import { describe, expect, it } from 'vitest';
import type { Element, Tab } from '@livediagram/document';
import { applyFixLine, applyFixLines, checkTab } from './diagram-check-engine';

// Diagram Check's fixes run through the agents' edit engine on the tab as it is now (docs/specs/008-canvas/
// diagram-check.md "Fixes"): what the lint suggested lands, and a fix whose element has gone answers null.

const sq = (id: string, x: number, label: string): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y: 0,
  width: 120,
  height: 60,
  label,
});

const overlapping: Tab = {
  id: 't',
  name: 'T',
  elements: [
    sq('a', 0, 'Orders'),
    sq('b', 60, 'Payments'),
    {
      id: 'x',
      type: 'arrow',
      from: { kind: 'pinned', elementId: 'a', anchor: 'e' },
      to: { kind: 'pinned', elementId: 'b', anchor: 'w' },
    },
  ],
};

describe('diagram-check-engine', () => {
  it('finds the overlap and its fix moves the box apart', () => {
    const check = checkTab(overlapping);
    const overlap = check.problems.find((f) => f.text === '"Orders" overlaps "Payments".');
    expect(overlap?.fix?.kind).toBe('edit');
    if (overlap?.fix?.kind !== 'edit') return;
    const after = applyFixLine(overlapping, overlap.fix.line);
    expect(after).not.toBeNull();
    const fixed = { ...overlapping, elements: after! };
    expect(checkTab(fixed).problems.some((f) => f.text === '"Orders" overlaps "Payments".')).toBe(
      false,
    );
  });

  it('answers null for a line that does not parse or no longer applies', () => {
    expect(applyFixLine(overlapping, 'frobnicate everything')).toBeNull();
    expect(applyFixLine(overlapping, 'set zz line=angled')).toBeNull();
  });

  it('runs Fix All line by line on the tab each left, skipping one that no longer applies', () => {
    const out = applyFixLines(overlapping, [
      'move b by=10,0',
      'set zz line=angled',
      'move b by=10,0',
    ]);
    expect(out?.applied).toBe(2);
    expect(out?.elements.find((el) => el.id === 'b')).toMatchObject({ x: 80 });
    expect(applyFixLines(overlapping, ['set zz line=angled'])).toBeNull();
    expect(applyFixLines(overlapping, [])).toBeNull();
  });
});
