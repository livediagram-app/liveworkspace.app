// A section's comment host is never drawn (docs/specs/006-site/site-snapshots.md "Site tabs").
import { describe, expect, it } from 'vitest';
import type { Element, Tab } from './index';
import { createShape } from '@liveworkspace/design-model/factories';
import { renderElementsToSvg } from './svg-render';
import { sectionThreadId } from './site/section-threads';

const host = {
  id: sectionThreadId('s1'),
  type: 'annotation',
  x: 900,
  y: 900,
  width: 44,
  height: 44,
  siteAnchor: { pageId: 'home', sectionId: 's1' },
  label: 'Features on Home',
} as unknown as Element;

describe('section comment hosts', () => {
  it('are left out of every drawing of the elements, and of its bounds', () => {
    const box = { ...createShape('square', 0, 0), id: 'box', width: 100, height: 100 } as Element;
    const tab = { id: 't', name: 'Tab', elements: [box, host] } as Tab;
    const svg = renderElementsToSvg(tab);
    expect(svg).not.toContain('Features on Home');
    expect(svg).not.toContain('<ellipse');
    const without = renderElementsToSvg({ ...tab, elements: [box] });
    expect(svg).toBe(without);
  });
});
