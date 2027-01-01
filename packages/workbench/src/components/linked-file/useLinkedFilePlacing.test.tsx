// @vitest-environment jsdom
// Placing and replacing a file (linked-files.md "Placing one", "Selected"): one add, one change, each of the newest.
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LinkedFile } from '@liveworkspace/element-model/linked-file';
import { useLinkedFilePlacing } from './useLinkedFilePlacing';

const h = vi.hoisted(() => ({ known: vi.fn() }));
vi.mock('./linked-file-face', () => ({ knownLinkedFile: h.known }));

const pdf: LinkedFile = { id: 'f1', name: 'Contract.pdf', group: 'pdf' };
const known: LinkedFile = { ...pdf, pages: 14 };
const empty = { type: 'image' as const, width: 200, height: 150, imageId: null };

type Picture = {
  type: 'image';
  width: number;
  height: number;
  imageId: string | null;
  locked?: boolean;
  linkedFile?: LinkedFile;
};

const setup = (more: object = {}) => {
  const deps = {
    blocked: false,
    spot: () => ({ x: 5, y: 6 }),
    sizeAt: () => ({ width: 300, height: 380 }),
    make: (x: number, y: number) => ({ ...empty, x, y }),
    add: vi.fn<(x: number, y: number, make: (x: number, y: number) => Picture) => void>(),
    change: vi.fn<(id: string, map: (el: Picture) => Picture) => void>(),
    ...more,
  };
  const view = renderHook((p: typeof deps) => useLinkedFilePlacing(p), { initialProps: deps });
  return { deps, view };
};

beforeEach(() => h.known.mockReset().mockResolvedValue(known));

describe('placing', () => {
  it('adds one element, at the drop, with all the file says of itself', async () => {
    const { deps, view } = setup();
    await act(async () => view.result.current.placeLinkedFile!(pdf, { x: 40, y: 50 }));
    expect(deps.add).toHaveBeenCalledTimes(1);
    const [x, y, make] = deps.add.mock.calls[0]!;
    expect([x, y]).toEqual([40, 50]);
    expect(make(1, 2)).toMatchObject({ x: 1, y: 2, width: 300, height: 380, linkedFile: known });
    expect(make(1, 2).imageId).toBeNull();
  });

  it('puts a chosen one where the editor places things', async () => {
    const { deps, view } = setup();
    await act(async () => view.result.current.placeLinkedFile!(pdf));
    expect(deps.add.mock.calls[0]!.slice(0, 2)).toEqual([5, 6]);
  });

  it('adds nothing where nothing can be, or can no longer be once it is looked up', async () => {
    const { deps, view } = setup();
    let answer: (file: LinkedFile) => void = () => {};
    h.known.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    act(() => view.result.current.placeLinkedFile!(pdf));
    view.rerender({ ...deps, blocked: true });
    await act(async () => answer(known));
    expect(deps.add).not.toHaveBeenCalled();
    expect(view.result.current.placeLinkedFile).toBeUndefined();
    expect(view.result.current.linkedFileSizeAt).toBeUndefined();
  });
});

describe('replacing', () => {
  it('changes one element once, keeping a locked one the size it is', () => {
    const { deps, view } = setup();
    view.result.current.replaceLinkedFile('el', pdf);
    expect(deps.change).toHaveBeenCalledTimes(1);
    const [id, map] = deps.change.mock.calls[0]!;
    expect(id).toBe('el');
    expect(map({ ...empty, imageId: 'img_1' })).toMatchObject({ imageId: null, linkedFile: pdf });
    expect(map({ ...empty, locked: true })).toMatchObject({
      width: 200,
      height: 150,
      linkedFile: pdf,
    });
  });
});
