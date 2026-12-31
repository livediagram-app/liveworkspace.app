// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHIP_LAYER, GHOST_CHIP_PAD_PX, NextGhosts } from './NextGhosts';
import { GHOST_CHIP_PX, GHOST_TOUCH_PX, type NextGhost } from '@/lib/next-ghosts';

// docs/specs/008-canvas/next-item-ghosts.md: a ghost is a button named for what it adds;
// a press adds it (opening the label on touch), commits a label being typed first, and never
// reaches the canvas behind it.

const child: NextGhost = {
  key: 'child',
  action: { type: 'mind', kind: 'child' },
  name: 'Add Child',
  label: 'Add Child',
  side: 'right',
  form: 'node',
  rect: { x: 314, y: 0, width: 250, height: 80 },
  outline: 'M 315 1 h 248 v 78 h -248 Z',
  connector: 'M 250 40 C 282 40, 282 40, 314 40',
};
const chip: NextGhost = {
  key: 'sibling',
  action: { type: 'mind', kind: 'sibling' },
  name: 'Add Sibling',
  label: 'Add Sibling',
  side: 'below',
  form: 'chip',
  rect: { x: 111, y: 86, width: 28, height: 28 },
  outline: '',
  connector: '',
};

afterEach(cleanup);

function draw(ghosts: NextGhost[], zoom = 1) {
  const onAdd = vi.fn();
  const onCanvasPress = vi.fn();
  const view = render(
    <div onPointerDown={onCanvasPress}>
      <NextGhosts nodeId="n1" ghosts={ghosts} zoom={zoom} onAdd={onAdd} />
    </div>,
  );
  return { onAdd, onCanvasPress, ...view };
}

describe('NextGhosts', () => {
  it('draws nothing without ghosts', () => {
    const { container } = draw([]);
    expect(container.querySelector('button')).toBeNull();
  });

  it('draws a whole ghost with its name and dashed connector, and a chip with its "+"', () => {
    const { container } = draw([child, chip]);
    const ghost = screen.getByRole('button', { name: 'Add Child' });
    expect(ghost.textContent).toContain('Add Child');
    expect(ghost.getAttribute('tabindex')).toBe('-1');
    expect(container.querySelectorAll('[data-next-ghost-connectors] path')).toHaveLength(1);
    const sibling = screen.getByRole('button', { name: 'Add Sibling' });
    expect(sibling.getAttribute('data-next-ghost-form')).toBe('chip');
    expect(sibling.textContent).toBe('');
  });

  it('covers the line a ghost stands on with the canvas colour, and only then', () => {
    const { container, unmount } = draw([child]);
    expect(container.querySelector('[data-next-ghost-cover]')).toBeNull();
    unmount();
    const covered = draw([{ ...child, hides: { d: 'M 0 0 A 9 9 0 0 1 9 9', width: 16 } }]);
    const [line, disc] = covered.container.querySelectorAll('[data-next-ghost-cover] path');
    expect(line!.getAttribute('d')).toBe('M 0 0 A 9 9 0 0 1 9 9');
    expect(line!.getAttribute('stroke')).toBe('var(--lvd-canvas-paper)');
    expect(line!.getAttribute('stroke-width')).toBe('16');
    expect(disc!.getAttribute('d')).toBe(child.outline);
    expect(disc!.getAttribute('fill')).toBe('var(--lvd-canvas-paper)');
  });

  it('leaves the name off a ghost too small on screen to hold it', () => {
    draw([child], 0.3);
    expect(screen.getByRole('button', { name: 'Add Child' }).textContent).toBe('');
  });

  it('pads a ghost shrunk by the zoom out to a finger-sized target', () => {
    draw([child], 0.1);
    const ghost = screen.getByRole('button', { name: 'Add Child' });
    // 44 screen px at 10% is 440 canvas px: the 80px-tall ghost pads 180 each way.
    expect(ghost.style.getPropertyValue('--ghost-pad-y')).toBe('180px');
    expect(ghost.style.getPropertyValue('--ghost-pad-x')).toBe('95px');
  });

  it('grows from a mouse click without opening the label, and the canvas never sees the press', () => {
    const { onAdd, onCanvasPress } = draw([child]);
    const ghost = screen.getByRole('button', { name: 'Add Child' });
    fireEvent.pointerDown(ghost, { pointerType: 'mouse' });
    fireEvent.click(ghost);
    expect(onAdd).toHaveBeenCalledWith('n1', child, { edit: false });
    expect(onCanvasPress).not.toHaveBeenCalled();
  });

  it('opens the new label from a tap', () => {
    const { onAdd } = draw([chip]);
    const ghost = screen.getByRole('button', { name: 'Add Sibling' });
    fireEvent.pointerDown(ghost, { pointerType: 'touch' });
    fireEvent.click(ghost);
    expect(onAdd).toHaveBeenCalledWith('n1', chip, { edit: true });
  });

  it('commits a label being typed before the growth', () => {
    const editor = document.createElement('div');
    editor.contentEditable = 'true';
    editor.tabIndex = 0;
    // jsdom has no isContentEditable; the label editor's element reports true in a browser.
    Object.defineProperty(editor, 'isContentEditable', { value: true });
    document.body.append(editor);
    editor.focus();
    const blur = vi.spyOn(editor, 'blur');
    draw([child]);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Add Child' }), {
      pointerType: 'touch',
    });
    expect(blur).toHaveBeenCalled();
    editor.remove();
  });

  it('keeps a double click and a right click off the canvas', () => {
    const onDouble = vi.fn();
    const onMenu = vi.fn();
    render(
      <div onDoubleClick={onDouble} onContextMenu={onMenu}>
        <NextGhosts nodeId="n1" ghosts={[child]} zoom={1} onAdd={vi.fn()} />
      </div>,
    );
    const ghost = screen.getByRole('button', { name: 'Add Child' });
    fireEvent.doubleClick(ghost);
    fireEvent.contextMenu(ghost);
    expect(onDouble).not.toHaveBeenCalled();
    expect(onMenu).not.toHaveBeenCalled();
  });

  it("gives a chip a full finger's pad on touch, layered over the node's resize grips", () => {
    // The grips layer paints the element's grips after its own children, so the chip lifts above them.
    const tree = render(
      <div data-selection-grips="" style={{ position: 'absolute', zIndex: 5 }}>
        <NextGhosts nodeId="n1" ghosts={[chip]} zoom={1} onAdd={vi.fn()} />
        <div data-ride-plane="" className="absolute inset-0">
          <div aria-label="Resize height" className="absolute" />
        </div>
      </div>,
    );
    const ghost = screen.getByRole('button', { name: 'Add Sibling' });
    expect(GHOST_CHIP_PX + GHOST_CHIP_PAD_PX * 2).toBeGreaterThanOrEqual(GHOST_TOUCH_PX);
    expect(ghost.className).toContain(`pointer-coarse:before:-inset-[${GHOST_CHIP_PAD_PX}px]`);
    expect(ghost.className).toContain(CHIP_LAYER);
    // Positioned with a z-index in the layer, so it stacks over the later, z-auto grip host.
    expect(ghost.className).toMatch(/\babsolute\b/);
    expect(tree.container.querySelector('[data-ride-plane]')!.className).not.toMatch(/\bz-/);
  });

  it('reads a zero zoom as 100%', () => {
    draw([child], 0);
    expect(screen.getByRole('button', { name: 'Add Child' }).textContent).toContain('Add Child');
  });

  it('draws the outline it is given, and says nothing its shape has no room for', () => {
    const diamond: NextGhost = {
      ...child,
      key: 'decision',
      action: { type: 'flowchart', step: 'decision' },
      name: 'Add Decision',
      label: 'Decision',
      room: 0.3,
      outline: 'M 1 1 L 2 2 Z',
    };
    const { container } = draw([diamond]);
    expect(container.querySelector('path[d="M 1 1 L 2 2 Z"]')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Add Decision' }).textContent).toBe('');
  });

  it("keeps a Decision's branch where its whole name does not fit, and on its chip", () => {
    const yes: NextGhost = {
      ...child,
      rect: { x: 0, y: 0, width: 90, height: 80 },
      name: 'Add Yes: Process',
      label: 'Yes: Process',
      short: 'Yes',
    };
    draw([yes, { ...yes, key: 'chip', form: 'chip', chipFace: { text: 'Yes' } }]);
    for (const b of screen.getAllByRole('button', { name: 'Add Yes: Process' }))
      expect(b.textContent).toBe('Yes');
  });

  it('fades every part in by the one animation, only where motion is welcome', () => {
    const { container } = draw([child, chip]);
    const faded = [
      ...container.querySelectorAll('[data-next-ghost]'),
      ...container.querySelectorAll('[data-next-ghost-connectors] path'),
    ];
    expect(faded).toHaveLength(3);
    for (const el of faded) {
      expect(el.getAttribute('class')).toContain('motion-safe:animate-ghost-in');
      // Its opacity is the fade's alone: a transition on it would fight the animation.
      expect(el.getAttribute('class')).not.toMatch(/\btransition(?!-)|opacity/);
      expect(el.getAttribute('class')).not.toContain('pointer-events-none');
    }
  });

  it('keeps its nodes, and so its fade, through a zoom or a re-render; another item gets new ones', () => {
    const view = render(<NextGhosts nodeId="n1" ghosts={[child]} zoom={1} onAdd={vi.fn()} />);
    const line = () => view.container.querySelector('[data-next-ghost-connectors] path');
    const before = screen.getByRole('button', { name: 'Add Child' });
    const lineBefore = line();
    view.rerender(<NextGhosts nodeId="n1" ghosts={[{ ...child }]} zoom={0.5} onAdd={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Add Child' })).toBe(before);
    expect(line()).toBe(lineBefore);
    view.rerender(<NextGhosts nodeId="n2" ghosts={[child]} zoom={0.5} onAdd={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Add Child' })).not.toBe(before);
    expect(line()).not.toBe(lineBefore);
    expect(before.isConnected).toBe(false);
  });
});
