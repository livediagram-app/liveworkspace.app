// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createShape, type BoxedElement, type ShapeKind } from '@livediagram/document';
import { IsometricDepthLayer } from './IsometricDepthLayer';

// docs/specs/008-canvas/isometric-view.md "A turned element's column turns with it": the side faces of a rotated box
// used to stand square under its turned top.
afterEach(cleanup);

function columnOf(shape: ShapeKind, rotation?: number) {
  const el = { ...createShape(shape, 0, 0), ...(rotation ? { rotation } : {}) } as BoxedElement;
  const { container } = render(<IsometricDepthLayer elements={[el]} />);
  return container.querySelector<HTMLElement>('[data-iso-column]')!;
}

describe('the side faces of a turned element', () => {
  it.each(['square', 'diamond'] as const)('turn with a %s', (shape) => {
    const column = columnOf(shape, 90);
    expect(column.style.rotate).toBe('90deg');
    // At a quarter turn the canvas's downward shift runs along the element's own x.
    expect(column.style.getPropertyValue('--iso-tx')).toBe(
      'calc(var(--iso-hx) * 0 + var(--iso-hy) * 1)',
    );
    const inner = column.firstElementChild as HTMLElement;
    expect(inner.style.getPropertyValue('--iso-hx')).toBe('var(--iso-tx)');
    expect(inner.style.getPropertyValue('--iso-hy')).toBe('var(--iso-ty)');
  });

  it('stay one node for an unturned box', () => {
    const column = columnOf('square');
    expect(column.style.rotate).toBe('');
    expect(column.hasAttribute('data-iso-wall')).toBe(true);
    expect(column.childElementCount).toBe(0);
  });
});
