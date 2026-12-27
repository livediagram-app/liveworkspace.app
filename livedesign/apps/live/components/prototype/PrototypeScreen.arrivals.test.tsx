// @vitest-environment jsdom
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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
import * as plain from './PrototypeScreen';

// As the editor's build runs it too: the React Compiler keeps a read that names nothing of what arrives.
const compiled = await vi.importActual<typeof import('./PrototypeScreen')>(
  './PrototypeScreen?compiled',
);

// docs/specs/007-editor/wireframe-pages.md "Sharing a prototype": a share link plays as the design opens, so the icon
// catalogues and the component library can arrive after the screen was first drawn.
const pages: Page[] = [{ id: 'p1', orientation: 'portrait', kind: 'wireframe', device: 'iphone' }];
const laid = layOutPages(pagesOf({ pages }));
const at = pageScreenRect(laid[0]!);

function play({ PrototypeScreen }: typeof plain, el: Element) {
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

// Once: the catalogues stay in for the rest of the file.
it('PrototypeScreen, compiled, draws its icons once the catalogues are in', async () => {
  const icon = {
    ...createShape('icon', at.x + 40, at.y + 120),
    icon: 'house',
    iconId: 'house',
  } as Element;
  const drawn = play(compiled, icon);
  const before = drawn();
  await act(async () => {
    await ensureIconCatalogs();
  });
  await waitFor(() => expect(drawn()).not.toBe(before));
});

describe.each([
  ['compiled', compiled],
  ['as written', plain],
])('PrototypeScreen, %s', (_how, module) => {
  it('draws an instance as its main once the library is in', () => {
    const instance = {
      ...createShape('square', at.x + 40, at.y + 120),
      shape: 'instance',
      componentId: 'hdr',
    } as Element;
    const drawn = play(module, instance);
    expect(drawn()).toContain('Missing');
    const main: DesignComponent = {
      id: 'hdr',
      name: 'Header',
      width: 200,
      height: 50,
      elements: [{ ...createShape('square', 0, 0), label: 'Acme' }],
      updatedAt: 1,
    };
    act(() => setComponentRegistry(new Map([[main.id, main]])));
    expect(drawn()).toContain('Acme');
    expect(drawn()).not.toContain('Missing');
  });
});
