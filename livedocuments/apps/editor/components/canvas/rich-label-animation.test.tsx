// @vitest-environment jsdom

// Rich text keeps its formatting under a Text animation, and still animates
// (docs/specs/028-animation/element-animations.md "Text").
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { BoxedElement, ShapeElement } from '@livedocuments/document';
import { renderLabel } from './element-labels';
import { ShapeInlineIconLayout } from './shape-inline-icon-layout';
import { textAnimationView } from '@/components/canvas/useTextAnimation';

const el = {
  id: 't',
  type: 'text',
  x: 0,
  y: 0,
  width: 200,
  height: 40,
  label: 'Hi all',
  richText: [{ text: 'Hi ', bold: true }, { text: 'all' }],
  textAnimation: 'typewriter',
} as BoxedElement;

describe('a rich label with a Text animation', () => {
  it('is split into its animated pieces inside each styled run', () => {
    const view = textAnimationView(el, ['Hi ', 'all'], '#111827', false);
    expect(view).toBeDefined();
    const { container } = render(
      renderLabel(
        el,
        'Hi all',
        'md',
        'left',
        'top',
        0,
        false,
        () => {},
        () => {},
        false,
        undefined,
        undefined,
        false,
        undefined,
        undefined,
        view,
      ),
    );
    const label = container.querySelector('[aria-label="Hi all"]')!;
    expect(label.className).toContain('lvd-tx');
    const [bold] = [...label.children] as HTMLElement[];
    expect(bold!.style.fontWeight).not.toBe('');
    expect(bold!.children.length).toBeGreaterThan(0);
  });
});

describe('a label beside an inline icon or a marker', () => {
  it('plays its Text animation too', () => {
    const shape = {
      ...el,
      type: 'shape',
      shape: 'square',
      richText: undefined,
    } as unknown as ShapeElement;
    const { container } = render(
      <ShapeInlineIconLayout
        element={shape}
        showIcon={false}
        marker="green-circle"
        position="left"
        iconStroke="#111827"
        isEditing={false}
        editor={null}
        textAnim={textAnimationView(shape, ['Hi all'], '#111827', false)}
        label="Hi all"
        textColor="#111827"
        textSize="md"
        alignX="center"
        alignY="middle"
        padding={0}
      />,
    );
    const label = container.querySelector('[aria-label="Hi all"]')!;
    expect(label.className).toContain('lvd-tx');
    expect(label.firstElementChild!.children.length).toBeGreaterThan(0);
  });
});
