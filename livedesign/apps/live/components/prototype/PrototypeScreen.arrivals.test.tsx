// @vitest-environment jsdom
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  createShape,
  layOutPages,
  pagesOf,
  pageScreenRect,
  type DesignComponent,
  type Element,
  type Page,
  type Tab,
} from '@livedesign/design';
import { ensureIconCatalogs } from '@liveworkspace/workbench/lib/icon-registry';
import { setComponentRegistry } from '@/lib/component-registry';
import { PrototypeScreen } from './PrototypeScreen';

// docs/specs/007-editor/wireframe-pages.md "Sharing a prototype": a share link plays as the design opens, so the icon
// catalogues and the component library can arrive after the screen was first drawn.
const pages: Page[] = [{ id: 'p1', orientation: 'portrait', kind: 'wireframe', device: 'iphone' }];
const laid = layOutPages(pagesOf({ pages }));
const at = pageScreenRect(laid[0]!);

function play(el: Element) {
  const tab: Tab = { id: 't', name: 'Flow', elements: [el], pages };
  const { container } = render(
    <PrototypeScreen
      tab={tab}
      page={laid[0]!}
      pages={laid}
      index={0}
      hotspots={null}
      lit={false}
      screenOnly={false}
      onFollow={() => {}}
    />,
  );
  return () => container.innerHTML;
}

afterEach(() => {
  cleanup();
  act(() => setComponentRegistry(null));
});

describe('PrototypeScreen', () => {
  it('draws its icons once the catalogues are in', async () => {
    const icon = {
      ...createShape('icon', at.x + 40, at.y + 120),
      icon: 'house',
      iconId: 'house',
    } as Element;
    const drawn = play(icon);
    const before = drawn();
    await act(async () => {
      await ensureIconCatalogs();
    });
    await waitFor(() => expect(drawn()).not.toBe(before));
  });

  it('draws an instance as its main once the library is in', () => {
    const instance = {
      ...createShape('square', at.x + 40, at.y + 120),
      shape: 'instance',
      componentId: 'hdr',
    } as Element;
    const drawn = play(instance);
    expect(drawn()).toContain('Missing');
    const main: DesignComponent = {
      id: 'hdr',
      name: 'Header',
      width: 200,
      height: 50,
      elements: [{ ...createShape('square', 0, 0), label: 'Acme' } as Element],
      updatedAt: 1,
    };
    act(() => setComponentRegistry(new Map([[main.id, main]])));
    expect(drawn()).toContain('Acme');
    expect(drawn()).not.toContain('Missing');
  });
});
