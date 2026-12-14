// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createImage, type Element } from '@livehuddle/document';
import { EditorContextMenu } from './EditorContextMenu';
import type { EditorContextMenuProps } from './EditorContextMenu.types';

// liveworkspace/docs/specs/011-workbench/remove-background.md "In the editor" and "Share roles": livehuddle's Image
// section offers Remove Background, or Restore Original once cut out, only where the picture may change.
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(cleanup);

function open(target: Element, given: Record<string, unknown> = {}) {
  const all: Record<string, unknown> = {
    menu: { mode: 'element', elementId: target.id, x: 10, y: 10 },
    elements: [target],
    theme: undefined,
    onClose: vi.fn(),
    onRemoveBackground: vi.fn(),
    onRestoreOriginal: vi.fn(),
    ...given,
  };
  const props = new Proxy(all, {
    get: (t, k: string) => (k in t ? t[k] : vi.fn()),
    has: () => true,
  }) as unknown as EditorContextMenuProps;
  const Host = () => EditorContextMenu(props);
  render(<Host />);
  // The Image section may open by itself (the only content section); open it only when shut.
  const image = screen.getByRole('button', { name: /^Image/ });
  if (image.getAttribute('aria-expanded') !== 'true') fireEvent.click(image);
  return all as {
    onClose: ReturnType<typeof vi.fn>;
    onRemoveBackground: ReturnType<typeof vi.fn>;
    onRestoreOriginal: ReturnType<typeof vi.fn>;
  };
}

const picture = (over: Record<string, unknown> = {}) =>
  ({ ...createImage(0, 0), id: 'img', imageId: 'img-1', ...over }) as Element;

describe('Remove Background in the Image section', () => {
  it('starts on this picture and closes the menu', async () => {
    const p = open(picture());
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Background' }));
    expect(p.onRemoveBackground).toHaveBeenCalledWith('img');
    expect(p.onClose).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Restore Original' })).toBeNull();
  });

  it('becomes Restore Original on a cut-out', async () => {
    const p = open(picture({ originalImageId: 'orig' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Restore Original' }));
    expect(p.onRestoreOriginal).toHaveBeenCalledWith('img');
    expect(screen.queryByRole('button', { name: 'Remove Background' })).toBeNull();
  });

  it('is offered on a locked image, whose picture may still change', async () => {
    open(picture({ locked: true }));
    expect(await screen.findByRole('button', { name: 'Remove Background' })).toBeTruthy();
  });

  it('is not offered where the picture may not change', async () => {
    open(picture(), { onRemoveBackground: undefined });
    expect(await screen.findByRole('button', { name: 'Change Image' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remove Background' })).toBeNull();
    cleanup();
    open(picture({ originalImageId: 'orig' }), { onRestoreOriginal: undefined });
    expect(await screen.findByRole('button', { name: 'Change Image' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Restore Original' })).toBeNull();
  });
});
