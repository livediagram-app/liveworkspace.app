// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHIP_LAYER, MIND_GHOST_CHIP_PAD_PX, MindGhosts } from './MindGhosts';
import { MIND_GHOST_CHIP_PX, MIND_GHOST_TOUCH_PX } from '@/lib/mind-ghosts';
import type { MindGhost } from '@/lib/mind-ghosts';

// docs/specs/009-elements/mind-node.md "Ghost child and sibling": a ghost is a button named for its growth;
// a press grows the node from it (opening the label on touch), commits a label being typed first, and never
// reaches the canvas behind it.

const child: MindGhost = {
  kind: 'child',
  side: 'right',
  form: 'node',
  rect: { x: 314, y: 0, width: 250, height: 80 },
  round: false,
  connector: 'M 250 40 C 282 40, 282 40, 314 40',
};
const chip: MindGhost = {
  kind: 'sibling',
  side: 'below',
  form: 'chip',
  rect: { x: 111, y: 86, width: 28, height: 28 },
  round: true,
  connector: '',
};

afterEach(cleanup);

function draw(ghosts: MindGhost[], zoom = 1) {
  const onGrow = vi.fn();
  const onCanvasPress = vi.fn();
  const view = render(
    <div onPointerDown={onCanvasPress}>
      <MindGhosts nodeId="n1" ghosts={ghosts} zoom={zoom} onGrow={onGrow} />
    </div>,
  );
  return { onGrow, onCanvasPress, ...view };
}

describe('MindGhosts', () => {
  it('draws nothing without ghosts', () => {
    const { container } = draw([]);
    expect(container.querySelector('button')).toBeNull();
  });

  it('draws a whole ghost with its name and dashed connector, and a chip with its "+"', () => {
    const { container } = draw([child, chip]);
    const ghost = screen.getByRole('button', { name: 'Add Child' });
    expect(ghost.textContent).toContain('Add Child');
    expect(ghost.getAttribute('tabindex')).toBe('-1');
    expect(container.querySelectorAll('[data-mind-ghost-connectors] path')).toHaveLength(1);
    const sibling = screen.getByRole('button', { name: 'Add Sibling' });
    expect(sibling.getAttribute('data-mind-ghost-form')).toBe('chip');
    expect(sibling.textContent).toBe('');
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
    const { onGrow, onCanvasPress } = draw([child]);
    const ghost = screen.getByRole('button', { name: 'Add Child' });
    fireEvent.pointerDown(ghost, { pointerType: 'mouse' });
    fireEvent.click(ghost);
    expect(onGrow).toHaveBeenCalledWith('n1', 'child', { edit: false });
    expect(onCanvasPress).not.toHaveBeenCalled();
  });

  it('opens the new label from a tap', () => {
    const { onGrow } = draw([chip]);
    const ghost = screen.getByRole('button', { name: 'Add Sibling' });
    fireEvent.pointerDown(ghost, { pointerType: 'touch' });
    fireEvent.click(ghost);
    expect(onGrow).toHaveBeenCalledWith('n1', 'sibling', { edit: true });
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
        <MindGhosts nodeId="n1" ghosts={[child]} zoom={1} onGrow={vi.fn()} />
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
        <MindGhosts nodeId="n1" ghosts={[chip]} zoom={1} onGrow={vi.fn()} />
        <div data-ride-plane="" className="absolute inset-0">
          <div aria-label="Resize height" className="absolute" />
        </div>
      </div>,
    );
    const ghost = screen.getByRole('button', { name: 'Add Sibling' });
    expect(MIND_GHOST_CHIP_PX + MIND_GHOST_CHIP_PAD_PX * 2).toBeGreaterThanOrEqual(
      MIND_GHOST_TOUCH_PX,
    );
    expect(ghost.className).toContain(`pointer-coarse:before:-inset-[${MIND_GHOST_CHIP_PAD_PX}px]`);
    expect(ghost.className).toContain(CHIP_LAYER);
    // Positioned with a z-index in the layer, so it stacks over the later, z-auto grip host.
    expect(ghost.className).toMatch(/\babsolute\b/);
    expect(tree.container.querySelector('[data-ride-plane]')!.className).not.toMatch(/\bz-/);
  });

  it('reads a zero zoom as 100%', () => {
    draw([child], 0);
    expect(screen.getByRole('button', { name: 'Add Child' }).textContent).toContain('Add Child');
  });

  it('rounds a ghost whose level is round', () => {
    draw([{ ...child, round: true }]);
    expect(screen.getByRole('button', { name: 'Add Child' }).className).toContain('rounded-full');
  });
});
