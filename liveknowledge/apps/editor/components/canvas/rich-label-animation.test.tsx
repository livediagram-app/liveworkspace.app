// @vitest-environment jsdom

// Rich text keeps its formatting under a Text animation, and still animates
// (docs/specs/028-animation/element-animations.md "Text").
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { BoxedElement } from '@liveknowledge/document';
import { renderLabel } from './element-labels';
import { textAnimationView } from './useTextAnimation';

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
