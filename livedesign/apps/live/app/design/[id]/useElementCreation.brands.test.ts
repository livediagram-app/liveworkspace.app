// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Tab } from '@livedesign/design';
import { ensureIconCatalogs } from '@liveworkspace/workbench/lib/icon-registry';
import { useElementCreation } from './useElementCreation';

// docs/specs/010-palette/brand-icons.md: a Brands mark placed from the palette is always a standalone icon element,
// never an inline icon in the selected shape, and lands named for its brand.
beforeAll(() => ensureIconCatalogs());

function setup() {
  const square = { id: 's', type: 'shape', shape: 'square', x: 0, y: 0, width: 100, height: 60 };
  const tab = { id: 't', name: 'Page', elements: [square] } as unknown as Tab;
  const beginDraw = vi.fn();
  const commitTabs = vi.fn();
  const { result } = renderHook(() =>
    useElementCreation({
      editsBlocked: false,
      imagesBlocked: false,
      activeId: 't',
      activeTab: tab,
      readSelection: () => ({ selectedId: 's' }) as never,
      commitTabs,
      setSelectedId: vi.fn(),
      setEditingId: vi.fn(),
      addBoxedAt: vi.fn(),
      beginDraw,
      pendingDraw: null,
      cancelDraw: vi.fn(),
      styleNewElement: (el) => el,
    }),
  );
  return { addIcon: result.current.addIcon, beginDraw, commitTabs };
}

describe('placing a Brands mark', () => {
  it('arms a standalone mark named for its brand, even with a shape selected', () => {
    const { addIcon, beginDraw, commitTabs } = setup();
    addIcon('brand-jira');
    expect(commitTabs).not.toHaveBeenCalled();
    expect(beginDraw).toHaveBeenCalledWith({
      type: 'shape',
      kind: 'icon',
      iconId: 'brand-jira',
      label: 'Jira',
    });
  });

  it('still folds a line-art icon into the selected shape', () => {
    const { addIcon, beginDraw, commitTabs } = setup();
    addIcon('database');
    expect(beginDraw).not.toHaveBeenCalled();
    expect(commitTabs).toHaveBeenCalled();
  });
});
