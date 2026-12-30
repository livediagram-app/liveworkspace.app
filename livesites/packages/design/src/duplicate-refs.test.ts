import { describe, expect, it } from 'vitest';
import type { Element, ShapeElement } from './index';
import { remapTabLinks } from '@liveworkspace/model-core/id-remap';

const shape = (id: string, extra: Partial<ShapeElement> = {}): ShapeElement =>
  ({
    id,
    type: 'shape',
    kind: 'rectangle',
    x: 0,
    y: 0,
    width: 10,
    height: 10,
    ...extra,
  }) as ShapeElement;

describe('remapTabLinks', () => {
  it('re-points tab and element links, keeps design and url links', () => {
    const els: Element[] = [
      shape('a', { link: { kind: 'tab', tabId: 't1' } }),
      shape('b', { link: { kind: 'element', tabId: 't1', elementId: 'a' } }),
      shape('c', { link: { kind: 'site', siteId: 'd', name: 'D' } }),
      shape('d', { link: { kind: 'url', url: 'https://x' } }),
      shape('e', { link: { kind: 'tab', tabId: 'elsewhere' } }),
    ];
    const out = remapTabLinks(els, new Map([['t1', 'T1']]));
    expect(out.map((e) => e.link)).toEqual([
      { kind: 'tab', tabId: 'T1' },
      { kind: 'element', tabId: 'T1', elementId: 'a' },
      { kind: 'site', siteId: 'd', name: 'D' },
      { kind: 'url', url: 'https://x' },
      { kind: 'tab', tabId: 'elsewhere' },
    ]);
  });
});
