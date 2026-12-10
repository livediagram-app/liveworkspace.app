// Two versions of one tab with every kind of change Compare Versions marks (compare-versions.md "How a change is
// drawn"), and a 500-element pair for its speed budget.
import {
  createPinnedArrow,
  createShape,
  type ArrowElement,
  type Element,
  type ShapeElement,
  type Tab,
} from '@livediagram/document';

export function shapeAt(
  id: string,
  x: number,
  y: number,
  extra: Partial<ShapeElement> = {},
): ShapeElement {
  return { ...createShape('square', x, y), id, x, y, width: 120, height: 60, ...extra };
}

export function arrowBetween(id: string, from: string, to: string): ArrowElement {
  return { ...createPinnedArrow(from, 'e', to, 'w'), id };
}

export const tabOf = (elements: Element[], extra: Partial<Tab> = {}): Tab => ({
  id: 'tab-1',
  name: 'Checkout',
  elements,
  ...extra,
});

/** From and To: one added, one removed, one moved, one resized, one relabelled, one restyled, an arrow re-pointed. */
export function everyKind(): { from: Tab; to: Tab } {
  const keep = shapeAt('keep', 0, 0, { label: 'Kept' });
  const gone = shapeAt('gone', 0, 200, { label: 'Legacy' });
  const move = shapeAt('move', 200, 0, { label: 'Queue' });
  const grow = shapeAt('grow', 400, 0, { label: 'Store' });
  const word = shapeAt('word', 600, 0, { label: 'Pay' });
  const paint = shapeAt('paint', 800, 0, { label: 'Audit' });
  const link = arrowBetween('link', 'keep', 'move');
  const from = tabOf([keep, gone, move, grow, word, paint, link]);
  const to = tabOf([
    keep,
    { ...move, x: 260, y: 140 },
    { ...grow, width: 220, height: 120 },
    { ...word, label: 'Payment' },
    { ...paint, fillColor: '#fde68a' },
    { ...link, to: { kind: 'pinned', elementId: 'grow', anchor: 'w' } },
    shapeAt('new', 0, 400, { label: 'Fraud check' }),
  ]);
  return { from, to };
}

/** A 500-element tab (400 shapes, 100 arrows) and a version of it with 60 changes of every kind. */
export function large(): { from: Tab; to: Tab } {
  const shapes: Element[] = [];
  for (let i = 0; i < 400; i++)
    shapes.push(shapeAt(`s${i}`, (i % 20) * 200, Math.floor(i / 20) * 120, { label: `Node ${i}` }));
  const arrows: Element[] = [];
  for (let i = 0; i < 100; i++) arrows.push(arrowBetween(`a${i}`, `s${i}`, `s${i + 1}`));
  const from = tabOf([...shapes, ...arrows]);
  const to = tabOf(
    [...shapes, ...arrows]
      .filter((el) => !['s390', 's391', 's392', 's393', 's394'].includes(el.id))
      .map((el, i) => {
        if (el.type !== 'shape' || i >= 50) return el;
        if (i % 5 === 0) return { ...el, x: el.x + 30 };
        if (i % 5 === 1) return { ...el, width: 160 };
        if (i % 5 === 2) return { ...el, label: `Renamed ${i}` };
        if (i % 5 === 3) return { ...el, fillColor: '#bfdbfe' };
        return el;
      })
      .concat(Array.from({ length: 5 }, (_, i) => shapeAt(`n${i}`, 4200, i * 120))),
  );
  return { from, to };
}
