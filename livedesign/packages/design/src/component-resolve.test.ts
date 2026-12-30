import { describe, expect, it } from 'vitest';
import { componentOverrideTargets, withOverride } from './component-resolve';
import { arrow, instanceOf, navMain } from './components.test.fixtures';
import type { DesignComponent } from './components';

describe('overrides', () => {
  it('lists the main elements that take one, named by their text or kind', () => {
    const main: DesignComponent = {
      ...navMain(),
      elements: [
        ...navMain().elements,
        arrow('ar', { kind: 'free', x: 0, y: 0 }, { kind: 'free', x: 1, y: 1 }),
        {
          id: 'd',
          type: 'freehand',
          x: 0,
          y: 0,
          width: 1,
          height: 1,
          closed: false,
          packedPoints: '',
        },
      ],
    };
    const targets = componentOverrideTargets(main);
    expect(targets.map((t) => [t.elementId, t.name, t.fields])).toEqual([
      ['bar', 'Shape', ['fillColor', 'strokeColor']],
      ['brand', 'Acme', ['label', 'textColor']],
      ['icon', 'Icon', ['strokeColor', 'iconId']],
      ['ar', 'Arrow', ['strokeColor']],
      ['d', 'Drawing', ['fillColor', 'strokeColor']],
    ]);
  });

  it('sets and clears one field, dropping empty entries', () => {
    const inst = instanceOf(navMain());
    const set = withOverride(inst, 'brand', 'label', 'Hi');
    expect(set.componentOverrides).toEqual({ brand: { label: 'Hi' } });
    const two = withOverride(set, 'brand', 'textColor', '#fff');
    const cleared = withOverride(
      withOverride(two, 'brand', 'label', undefined),
      'brand',
      'textColor',
      undefined,
    );
    expect(cleared).not.toHaveProperty('componentOverrides');
  });
});
